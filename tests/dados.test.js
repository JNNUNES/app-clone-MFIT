import test, { beforeEach } from 'node:test'
import assert from 'node:assert/strict'

const memoria = () => {
  const m = new Map()
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), chaves: () => [...m.keys()] }
}
const instalar = () => {
  Object.defineProperty(globalThis, 'localStorage', { value: memoria(), configurable: true })
  Object.defineProperty(globalThis, 'sessionStorage', { value: memoria(), configurable: true })
}
instalar()
const d = await import('../src/dados.js')
const nega = (p, texto = /não tem acesso/i) => assert.rejects(p, (e) => e instanceof d.ErroApp && texto.test(e.message))

beforeEach(instalar)

const rotinaPronta = async (alunoId, nome = 'Nova') => {
  const r = await d.salvarRascunho({ alunoId, nome, treinos: [
    { id: 'x', nome: 'X', itens: [{ id: 'i1', exercicioId: 'leg-press', nomeExercicio: 'Leg press', bloco: null, observacao: '', series: [{ tipo: 'normal', repeticoes: '10', carga: 50, descansoSeg: 60 }] }] },
    { id: 'y', nome: 'Y', itens: [{ id: 'i2', exercicioId: 'prancha', nomeExercicio: 'Prancha', bloco: null, observacao: '', series: [{ tipo: 'normal', repeticoes: '3', carga: null, descansoSeg: 30 }] }] },
  ] })
  return r
}

test('sem entrar, nada é lido', async () => {
  await nega(d.listarAlunos(), /entre/i)
})

test('personal só alcança os próprios alunos', async () => {
  await d.entrar('paula')
  assert.deepEqual((await d.listarAlunos()).map((a) => a.id).sort(), ['ana', 'bruno', 'caio'])
  await nega(d.obterAluno('elis'))
  await nega(d.historico('elis'))
  await nega(d.evolucao('elis'))
  await nega(d.obterRotina('r-elis'))
  await nega(d.obterSessao('s-elis-1'))
  await nega(d.responderFeedback('s-elis-1', 'oi'))
  await nega(d.salvarRascunho({ alunoId: 'elis', nome: 'x', treinos: [] }))
  await nega(d.salvarAluno({ id: 'elis', nome: 'Outra', email: 'o@exemplo.test' }))
  await nega(d.definirAtivo('elis', false))
  await nega(d.definirAtivo('otavio', false))
  await nega(d.listarPessoas())
  assert.ok((await d.listarFeedbacks()).every((f) => ['ana', 'bruno'].includes(f.alunoId)))
})

test('modelo de um personal não aparece para outro', async () => {
  await d.entrar('otavio')
  assert.deepEqual(await d.listarModelos(), [])
  await nega(d.obterRotina('m-base'))
  await nega(d.copiarRotina('m-base', 'elis'))
  await nega(d.excluirModelo('m-base'))
})

test('aluno só vê o que é dele e não prescreve', async () => {
  await d.entrar('ana')
  assert.equal((await d.historico('ana')).length, 5)
  await nega(d.historico('bruno'))
  await nega(d.obterSessao('s-bruno-8'))
  await nega(d.obterRotina('r-ana'))
  await nega(d.publicarRotina('r-ana'))
  await nega(d.responderFeedback('s-ana-2', 'oi'))
  await nega(d.salvarExercicio({ nome: 'x', grupo: 'Peito', equipamento: 'Barra', instrucoes: '' }))
  await nega(d.resumoAdmin())
})

test('administração não vê treinos nem feedback', async () => {
  await d.entrar('gestao')
  await nega(d.historico('ana'))
  await nega(d.evolucao('ana'))
  await nega(d.obterSessao('s-ana-2'))
  await nega(d.obterRotina('r-ana'))
  await nega(d.listarFeedbacks())
  const pessoas = JSON.stringify(await d.listarPessoas())
  assert.ok(!/esforco|sessoes|ultimoTreino|carga/.test(pessoas))
})

test('publicar congela a versão, arquiva a rotina anterior e recomeça a ordem', async () => {
  await d.entrar('paula')
  const r = await rotinaPronta('ana')
  await d.entrar('ana')
  assert.equal((await d.inicioAluno()).versao.nome, 'Força inicial')
  await d.entrar('paula')
  await d.publicarRotina(r.id)
  assert.equal((await d.obterRotina('r-ana')).arquivada, true)
  await d.entrar('ana')
  const casa = await d.inicioAluno()
  assert.equal(casa.versao.nome, 'Nova')
  assert.equal(casa.proximo.id, 'x')
  assert.equal((await d.historico('ana')).length, 5)
})

test('editar rascunho não muda o que o aluno vê; republicar no meio do treino não muda a sessão', async () => {
  await d.entrar('paula')
  const r = await rotinaPronta('caio')
  await d.publicarRotina(r.id)
  await d.entrar('caio')
  const s = await d.iniciarSessao()
  await d.entrar('paula')
  const rasc = await d.obterRotina(r.id)
  rasc.treinos.shift()
  await d.salvarRascunho(rasc)
  await d.entrar('caio')
  assert.equal((await d.inicioAluno()).versao.treinos.length, 2)
  await d.entrar('paula')
  await d.publicarRotina(r.id)
  await d.entrar('caio')
  const casa = await d.inicioAluno()
  assert.equal(casa.versao.numero, 2)
  assert.equal(casa.emAndamento.id, s.id)
  const aberta = await d.obterSessao(s.id)
  assert.equal(aberta.treino.itens[0].nomeExercicio, 'Leg press')
  await d.registrarSerie(s.id, 'i1', 1, { carga: 50, repeticoes: 10, feita: true })
  await d.finalizarSessao(s.id, { esforco: 3 })
  assert.equal((await d.inicioAluno()).proximo.id, 'y')
})

test('publicar rotina incompleta é recusado', async () => {
  await d.entrar('paula')
  const r = await d.salvarRascunho({ alunoId: 'caio', nome: '', treinos: [] })
  await nega(d.publicarRotina(r.id), /nome/i)
  await nega(d.publicarRotina('m-base'), /modelo/i)
})

test('modelo é copiado: mudar um não muda o outro', async () => {
  await d.entrar('paula')
  const copia = await d.copiarRotina('m-base', 'caio')
  assert.equal(copia.alunoId, 'caio')
  const modelo = await d.obterRotina('m-base')
  modelo.treinos[0].nome = 'Mudou'
  await d.salvarRascunho(modelo)
  assert.equal((await d.obterRotina(copia.id)).treinos[0].nome, 'Treino A')
  await d.excluirModelo('m-base')
  await nega(d.obterRotina('m-base'), /não encontrad/i)
  await d.obterRotina(copia.id)
  await nega(d.excluirModelo('r-ana'), /modelo/i)
})

test('treino: retoma, sugere a carga anterior, valida e finaliza uma só vez', async () => {
  await d.entrar('ana')
  const s = await d.iniciarSessao('fa')
  assert.equal((await d.iniciarSessao('fb')).id, s.id)
  assert.equal(s.series[0].carga, 45)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: -1, repeticoes: 10, feita: true }), /carga/i)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: NaN, repeticoes: 10, feita: true }), /carga/i)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: 40, repeticoes: null, feita: true }), /repetições/i)
  await nega(d.registrarSerie(s.id, 'fa1', 9, { carga: 40, repeticoes: 1, feita: true }), /não encontrad/i)
  await d.registrarSerie(s.id, 'fa1', 1, { carga: 42.5, repeticoes: 9, feita: true })
  assert.deepEqual([(await d.obterSessao(s.id)).series[0]].map((x) => [x.carga, x.repeticoes, x.feita]), [[42.5, 9, true]])
  await nega(d.finalizarSessao(s.id, { esforco: 0 }), /esforço/i)
  await d.finalizarSessao(s.id, { esforco: 4, comentario: ' ok ' })
  const repetida = await d.finalizarSessao(s.id, { esforco: 1, comentario: 'outro' })
  assert.deepEqual([repetida.esforco, repetida.comentario], [4, 'ok'])
  assert.equal((await d.historico('ana')).length, 6)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: 1, repeticoes: 1, feita: true }), /finalizado/i)
  await nega(d.descartarSessao(s.id), /finalizado/i)
})

test('descartar apaga só o treino em andamento', async () => {
  await d.entrar('ana')
  const s = await d.iniciarSessao()
  await d.descartarSessao(s.id)
  assert.equal((await d.inicioAluno()).emAndamento, null)
  assert.equal((await d.historico('ana')).length, 5)
})

test('feedback respondido chega ao aluno e sai dos pendentes', async () => {
  await d.entrar('paula')
  assert.deepEqual((await d.listarFeedbacks({ pendentes: true })).map((f) => f.id), ['s-ana-2', 's-bruno-8'])
  await nega(d.responderFeedback('s-ana-2', '  '), /resposta/i)
  await d.responderFeedback('s-ana-2', 'Reduza a carga.')
  assert.equal((await d.resumoPersonal()).semResposta, 1)
  await d.entrar('ana')
  assert.equal((await d.historico('ana'))[0].resposta, 'Reduza a carga.')
})

test('aluno arquivado sai da lista, não entra, e volta com o histórico', async () => {
  await d.entrar('paula')
  await d.definirAtivo('ana', false)
  assert.ok(!(await d.listarAlunos()).some((a) => a.id === 'ana'))
  assert.deepEqual((await d.listarAlunos({ arquivados: true })).map((a) => a.id), ['ana'])
  await nega(d.entrar('ana'), /inativ/i)
  await d.definirAtivo('ana', true)
  assert.equal((await d.historico('ana')).length, 5)
})

test('e-mail inválido ou repetido é recusado; aluno novo fica vinculado', async () => {
  await d.entrar('paula')
  await nega(d.salvarAluno({ nome: 'Z', email: 'sem-arroba' }), /e-mail/i)
  await nega(d.salvarAluno({ nome: 'Z', email: 'ELIS@exemplo.test' }), /já existe/i)
  await nega(d.salvarAluno({ nome: ' ', email: 'z@exemplo.test' }), /nome/i)
  const z = await d.salvarAluno({ nome: 'Zeca', email: 'z@exemplo.test' })
  assert.equal((await d.obterAluno(z.id)).nome, 'Zeca')
})

test('trocar vínculo passa o histórico para o novo personal', async () => {
  await d.entrar('gestao')
  await nega(d.trocarVinculo('ana', 'bruno'), /personal/i)
  await d.trocarVinculo('ana', 'otavio')
  await d.entrar('otavio')
  assert.equal((await d.historico('ana')).length, 5)
  await d.salvarRascunho(await d.obterRotina('r-ana'))
  await d.entrar('paula')
  await nega(d.historico('ana'))
  await nega(d.obterRotina('r-ana'))
})

test('personal desativado: alunos ficam sem personal e continuam treinando', async () => {
  await d.entrar('gestao')
  assert.equal((await d.resumoAdmin()).semPersonal, 1)
  await d.definirAtivo('paula', false)
  assert.equal((await d.resumoAdmin()).semPersonal, 4)
  await nega(d.entrar('paula'), /inativ/i)
  await nega(d.definirAtivo('gestao', false))
  await d.entrar('ana')
  assert.ok((await d.iniciarSessao()).id)
})

test('exercício próprio é privado; o geral só a administração muda', async () => {
  await d.entrar('paula')
  const novo = await d.salvarExercicio({ nome: 'Remada da Paula', grupo: 'Costas', equipamento: 'Barra', instrucoes: 'Teste' })
  assert.equal((await d.listarExercicios({ busca: 'PAULA' })).length, 1)
  assert.equal((await d.listarExercicios({ busca: 'triceps' })).length > 0, true)
  await nega(d.salvarExercicio({ id: 'leg-press', nome: 'x', grupo: 'Peito', equipamento: 'Barra' }))
  await d.favoritar(novo.id, true)
  await d.favoritar(novo.id, true)
  assert.equal((await d.listarExercicios({ favoritos: true })).length, 2)
  await d.entrar('otavio')
  assert.equal((await d.listarExercicios({ busca: 'paula' })).length, 0)
  await d.entrar('gestao')
  await d.salvarExercicio({ id: 'leg-press', nome: 'Pressão de pernas', grupo: 'Quadríceps', equipamento: 'Máquina', instrucoes: '' })
  await d.arquivarExercicio('prancha')
  assert.equal((await d.listarExercicios({ busca: 'prancha' })).length, 0)
})

test('dados corrompidos: o app recomeça e guarda o conteúdo antigo', async () => {
  for (const ruim of ['{quebrado', 'null', '{"usuarios":[]}']) {
    instalar()
    localStorage.setItem(d.CHAVE, ruim)
    assert.ok((await d.usuariosDemo()).length > 0)
    const guardada = localStorage.chaves().find((k) => k.startsWith(d.CHAVE + ':recuperacao'))
    assert.equal(localStorage.getItem(guardada), ruim)
  }
})

test('falha ao gravar vira mensagem para o usuário', async () => {
  await d.entrar('paula')
  await d.listarAlunos()
  localStorage.setItem = () => { throw new Error('QuotaExceededError') }
  await nega(d.salvarAluno({ nome: 'Z', email: 'z@exemplo.test' }), /salvar/i)
})
