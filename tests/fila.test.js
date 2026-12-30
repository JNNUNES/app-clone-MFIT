import test from 'node:test'
import assert from 'node:assert/strict'
import { ErroApp, ErroConexao } from '../src/erros.js'
import { criarFila } from '../src/fila.js'

const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) } }
const sessao = (id = 's1') => ({ id, fim: null, series: [1, 2, 3].map((numero) => ({ itemId: 'a', numero, carga: 10, repeticoes: null, feita: false })) })
const feita = (carga) => ({ carga, repeticoes: 8, feita: true })

// Banco de mentira: guarda o que chegou e obedece ao comportamento pedido em cada teste.
function montar({ armazem = memoria(), chave = 'k' } = {}) {
  const banco = { chegou: [], rede: async () => {} }
  const fila = criarFila({ chave, armazem, enviar: async (id, envio) => { await banco.rede(envio, () => banco.chegou.push(envio)); banco.chegou.push(envio) } })
  return { banco, fila, armazem }
}
const resumo = (banco) => banco.chegou.map((e) => (e.tipo === 'fim' ? 'fim' : `${e.numero}:${e.carga}`))
const cair = async () => { throw new ErroConexao() }

test('envia na ordem e limpa a cópia ao terminar', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  fila.serie('a', 1, feita(20))
  fila.serie('a', 2, feita(30))
  fila.finalizar({ esforco: 3, comentario: 'ok' })
  assert.equal(fila.estado().pendentes, 3)
  await fila.enviarTudo()
  assert.deepEqual(resumo(banco), ['1:20', '2:30', 'fim'])
  assert.equal(fila.atual(), null)
})

test('sem conexão: guarda, sobrevive a recarregar e retoma', async () => {
  const { banco, fila, armazem } = montar()
  fila.abrir(sessao())
  banco.rede = cair
  fila.serie('a', 1, feita(20))
  await fila.enviarTudo()
  assert.deepEqual([fila.estado().pendentes, fila.estado().semConexao, fila.estado().recusa], [1, true, null])
  fila.finalizar({ esforco: 3, comentario: '' })
  await fila.enviarTudo()

  const depois = montar({ armazem })
  assert.equal(depois.fila.atual().series[0].carga, 20)
  assert.ok(depois.fila.atual().fim)
  await depois.fila.enviarTudo()
  assert.deepEqual(resumo(depois.banco), ['1:20', 'fim'])
  assert.deepEqual([depois.fila.estado().pendentes, depois.fila.estado().semConexao], [0, false])
})

test('resposta perdida: reenvia o mesmo envio, sem pular nem inventar', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  fila.serie('a', 1, feita(20))
  fila.serie('a', 2, feita(30))
  banco.rede = async (_, gravar) => { gravar(); throw new ErroConexao() }
  await fila.enviarTudo()
  banco.rede = async () => {}
  await fila.enviarTudo()
  assert.deepEqual(resumo(banco), ['1:20', '1:20', '2:30'])
  assert.equal(banco.chegou[0].id, banco.chegou[1].id)
})

test('mudar a mesma série durante o envio manda o valor novo por último', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  fila.serie('a', 1, feita(20))
  let soltar
  banco.rede = () => new Promise((r) => { soltar = r })
  const envio = fila.enviarTudo()
  await new Promise(setImmediate)
  fila.serie('a', 1, feita(25))
  fila.enviarTudo()
  banco.rede = async () => {}
  soltar()
  await envio
  assert.deepEqual(resumo(banco), ['1:20', '1:25'])
  assert.equal(fila.estado().pendentes, 0)
  assert.equal(fila.atual().series[0].carga, 25)
})

test('digitar várias vezes na mesma série sem conexão envia só o último valor', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  for (const c of [2, 22, 22.5]) fila.serie('a', 1, feita(c))
  await fila.enviarTudo()
  assert.deepEqual(resumo(banco), ['1:22.5'])
})

test('recusa do banco: explica, para e mantém a cópia até a pessoa decidir', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  fila.serie('a', 1, feita(20))
  banco.rede = async () => { throw new ErroApp('Este treino já foi finalizado.') }
  await fila.enviarTudo()
  assert.deepEqual([fila.estado().pendentes, fila.estado().recusa, fila.estado().semConexao], [1, 'Este treino já foi finalizado.', false])
  assert.equal(fila.atual().series[0].carga, 20)
  banco.rede = async () => {}
  await fila.enviarTudo()
  assert.deepEqual([fila.estado().pendentes, fila.estado().recusa], [0, null])
  fila.apagar()
  assert.equal(fila.atual(), null)
})

test('abrir de novo o mesmo treino não desfaz o que falta enviar; outro treino não passa por cima', async () => {
  const { banco, fila } = montar()
  fila.abrir(sessao())
  banco.rede = cair
  fila.serie('a', 1, feita(20))
  await fila.enviarTudo()
  fila.abrir(sessao())
  assert.equal(fila.atual().series[0].carga, 20)
  assert.throws(() => fila.abrir(sessao('s2')), ErroApp)
  assert.equal(fila.atual().id, 's1')
})

test('outra pessoa no mesmo aparelho não vê nem envia a fila', async () => {
  const armazem = memoria()
  const a = montar({ armazem, chave: 'ana' })
  a.fila.abrir(sessao())
  a.fila.serie('a', 1, feita(20))
  const b = montar({ armazem, chave: 'bruno' })
  assert.equal(b.fila.atual(), null)
  await b.fila.enviarTudo()
  assert.deepEqual(resumo(b.banco), [])
  assert.equal(a.fila.estado().pendentes, 1)
})

test('aparelho sem espaço: avisa e não finge que guardou', () => {
  const armazem = { ...memoria(), setItem: () => { throw new Error('QuotaExceededError') } }
  const { fila } = montar({ armazem })
  assert.throws(() => fila.abrir(sessao()), /salvar neste navegador/)
})
