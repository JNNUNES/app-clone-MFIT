// Camada de dados do app sobre o banco local, com pessoas próprias em cada teste.
import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { pessoas, publica, servico, url } from './apoio.js'
import { SENHA_TESTE } from '../scripts/semente.js'

const m = new Map()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) } })
Object.assign(process.env, { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: publica })
const d = await import('../src/dados.js')

let p, id
beforeEach(async () => { p = await pessoas(); id = p.ids })
afterEach(async () => { cairRede(false); await d.sair(); m.clear(); await p.remover() })

const como = (nome) => d.entrar(p.email(nome), SENHA_TESTE)
const nega = (promessa, texto = /não tem acesso/i) => assert.rejects(promessa, (e) => (e instanceof d.ErroApp && texto.test(e.message)) || assert.fail(e))
const nomes = (lista) => lista.map((x) => Object.keys(id).find((k) => id[k] === x.id))
const evolucaoDe = async (nome) => (await d.historico(id[nome])).length

const redeReal = globalThis.fetch
const cairRede = (caida) => { globalThis.fetch = caida ? async () => { throw new TypeError('fetch failed') } : redeReal }

const rotinaPronta = (alunoId, nome = 'Nova') => d.salvarRascunho({ alunoId, nome, treinos: [
  { id: 'x', nome: 'X', itens: [{ id: 'i1', exercicioId: 'leg-press', nomeExercicio: 'Leg press', bloco: null, observacao: '', series: [{ tipo: 'normal', repeticoes: '10', carga: 50, descansoSeg: 60 }] }] },
  { id: 'y', nome: 'Y', itens: [{ id: 'i2', exercicioId: 'prancha', nomeExercicio: 'Prancha', bloco: null, observacao: '', series: [{ tipo: 'normal', repeticoes: '3', carga: null, descansoSeg: 30 }] }] },
] })

test('entrar: senha errada e e-mail inexistente dão a mesma resposta; cadastro inativo não entra', async () => {
  await nega(d.entrar(p.email('ana'), 'senha-errada-aqui'), /^E-mail ou senha incorretos\.$/)
  await nega(d.entrar(p.email('ninguem'), SENHA_TESTE), /^E-mail ou senha incorretos\.$/)
  await nega(d.entrar(' ', ''), /informe/i)
  assert.equal(await d.usuarioAtual(), null)
  await servico.from('perfis').update({ ativo: false }).eq('id', id.ana)
  await nega(como('ana'), /não está ativo/)
  assert.equal(await d.usuarioAtual(), null)
})

test('personal só alcança os próprios alunos', async () => {
  await como('paula')
  assert.deepEqual(nomes(await d.listarAlunos()), ['ana', 'bruno', 'caio'])
  assert.deepEqual(await d.historico(id.elis), [])
  await nega(d.obterAluno(id.elis))
  await nega(d.obterRotina(id['r-elis']))
  await nega(d.obterSessao(id['s-elis-1']))
  await nega(d.obterAluno('endereco-inventado'))
  await nega(d.copiarRotina(id['r-elis']))
  assert.deepEqual(await d.listarPessoas({ busca: 'elis' }), [])
  assert.deepEqual(new Set((await d.listarFeedbacks()).lista.map((f) => f.nomeAluno)), new Set(['Ana Aluna', 'Bruno Aluno']))
})

test('publicar congela a versão, arquiva a rotina anterior e recomeça a ordem', async () => {
  await como('paula')
  const r = await rotinaPronta(id.ana)
  await como('ana')
  assert.equal((await d.inicioAluno()).versao.nome, 'Força inicial')
  await como('paula')
  const publicada = await d.publicarRotina(r)
  assert.deepEqual([publicada.versao.numero, publicada.alterada], [1, false])
  assert.equal((await d.obterRotina(id['r-ana'])).arquivada, true)
  await como('ana')
  const casa = await d.inicioAluno()
  assert.deepEqual([casa.versao.nome, casa.proximo.id, casa.dias.length], ['Nova', 'x', 5])
  assert.match(casa.proximo.itens[0].instrucoes, /\w/)
})

test('editar rascunho não muda o que o aluno vê; republicar no meio do treino não muda a sessão', async () => {
  await como('paula')
  let r = await d.publicarRotina(await rotinaPronta(id.caio))
  await como('caio')
  const s = await d.iniciarSessao('x')
  await como('paula')
  r.treinos.shift()
  r = await d.salvarRascunho(r)
  await como('caio')
  assert.equal((await d.inicioAluno()).versao.treinos.length, 2)
  await como('paula')
  await d.publicarRotina(r)
  await como('caio')
  const casa = await d.inicioAluno()
  assert.deepEqual([casa.versao.numero, casa.emAndamento.id], [2, s.id])
  assert.equal((await d.obterSessao(s.id)).treino.itens[0].nomeExercicio, 'Leg press')
  await d.registrarSerie(s.id, 'i1', 1, { carga: 50, repeticoes: 10, feita: true })
  assert.deepEqual(await d.finalizarSessao(s.id, { esforco: 3 }), { enviado: true })
  assert.equal((await d.inicioAluno()).proximo.id, 'y')
})

test('publicar rotina incompleta é recusado no app e no banco', async () => {
  await como('paula')
  const vazia = await d.salvarRascunho({ alunoId: id.caio, nome: '', treinos: [] })
  await nega(d.publicarRotina(vazia), /nome/i)
  await nega(d.publicarRotina({ ...(await rotinaPronta(id.caio)), id: vazia.id, revisao: vazia.revisao }), /incompleta/)
  await nega(d.publicarRotina(await d.obterRotina(id['m-base'])), /modelo/i)
})

test('duas abas: a revisão antiga é recusada e não apaga a mais nova', async () => {
  await como('paula')
  const [aba1, aba2] = await Promise.all([d.obterRotina(id['r-ana']), d.obterRotina(id['r-ana'])])
  await d.salvarRascunho({ ...aba1, nome: 'Da aba 1' })
  await assert.rejects(d.salvarRascunho({ ...aba2, nome: 'Da aba 2' }), d.ErroConflito)
  await assert.rejects(d.publicarRotina(aba2), d.ErroConflito)
  assert.equal((await d.obterRotina(id['r-ana'])).nome, 'Da aba 1')
})

test('modelo é copiado: mudar um não muda o outro', async () => {
  await como('paula')
  const copia = await d.copiarRotina(id['m-base'], id.caio)
  assert.deepEqual([copia.alunoId, copia.nome], [id.caio, 'força A/B'])
  const modelo = await d.obterRotina(id['m-base'])
  modelo.treinos[0].nome = 'Mudou'
  await d.salvarRascunho(modelo)
  assert.equal((await d.obterRotina(copia.id)).treinos[0].nome, 'Treino A')
  await d.excluirModelo(id['m-base'])
  await nega(d.obterRotina(id['m-base']), /removida/)
  await nega(d.excluirModelo(id['r-ana']), /modelo/i)
})

test('treino: retoma, sugere a carga anterior, valida e finaliza uma só vez', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fa')
  assert.equal((await d.iniciarSessao('fb')).id, s.id)
  assert.equal(s.series[0].carga, 45)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: -1, repeticoes: 10, feita: true }), /carga/i)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: NaN, repeticoes: 10, feita: true }), /carga/i)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: 40, repeticoes: null, feita: true }), /repetições/i)
  await nega(d.registrarSerie(s.id, 'fa1', 9, { carga: 40, repeticoes: 1, feita: true }), /não encontrad/i)
  await d.registrarSerie(s.id, 'fa1', 1, { carga: 42.5, repeticoes: 9, feita: true })
  await nega(d.finalizarSessao(s.id, { esforco: 0 }), /esforço/i)
  await d.finalizarSessao(s.id, { esforco: 4, comentario: ' ok ' })
  await nega(d.finalizarSessao(s.id, { esforco: 1 }), /finalizado/i)
  await nega(d.registrarSerie(s.id, 'fa1', 1, { carga: 1, repeticoes: 1, feita: true }), /finalizado/i)
  await nega(d.descartarSessao(s.id), /finalizado/i)
  const [feito] = await d.historico(id.ana)
  assert.deepEqual([feito.id, feito.esforco, feito.comentario, feito.series[0].carga, feito.series[0].repeticoes, await evolucaoDe('ana')], [s.id, 4, 'ok', 42.5, 9, 6])
})

test('sem conexão: registra, finaliza, recarrega e depois chega um único treino completo', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fb')
  cairRede(true)
  await d.registrarSerie(s.id, 'fb1', 1, { carga: 33, repeticoes: 9, feita: true })
  await d.registrarSerie(s.id, 'fb1', 2, { carga: 34, repeticoes: 8, feita: true })
  assert.equal((await d.obterSessao(s.id)).series[1].carga, 34)
  assert.equal((await d.inicioAluno()).emAndamento.id, s.id)
  assert.deepEqual(await d.finalizarSessao(s.id, { esforco: 5, comentario: 'No porão' }), { enviado: false })
  assert.deepEqual([d.situacaoDaFila().pendentes, d.situacaoDaFila().semConexao], [3, true])
  await nega(d.iniciarSessao('fa'), /ainda não foi enviado/)
  cairRede(false)
  const casa = await d.inicioAluno()
  assert.deepEqual([casa.emAndamento, casa.proximo.id, d.situacaoDaFila().pendentes], [null, 'fa', 0])
  const [feito] = await d.historico(id.ana)
  assert.deepEqual([feito.id, feito.comentario, feito.series.slice(0, 3).map((x) => x.carga), await evolucaoDe('ana')], [s.id, 'No porão', [33, 34, 32.5], 6])
})

test('resposta perdida ao gravar e ao finalizar não duplica nem falha', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fa')
  const perderResposta = () => { globalThis.fetch = async (...a) => { await redeReal(...a); throw new TypeError('fetch failed') } }
  perderResposta()
  await d.registrarSerie(s.id, 'fa1', 1, { carga: 50, repeticoes: 5, feita: true })
  assert.equal((await d.finalizarSessao(s.id, { esforco: 2 })).enviado, false)
  cairRede(false)
  await d.tentarEnviar()
  assert.deepEqual([d.situacaoDaFila().pendentes, d.situacaoDaFila().recusa, await evolucaoDe('ana')], [0, null, 6])
})

test('treino descartado em outro aparelho: o que faltava enviar é recusado, explicado e mantido', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fa')
  const outro = await p.cliente('ana')
  await outro.rpc('descartar_sessao', { p_sessao: s.id })
  await d.registrarSerie(s.id, 'fa1', 1, { carga: 50, repeticoes: 5, feita: true })
  await d.tentarEnviar()
  assert.match(d.situacaoDaFila().recusa, /não existe mais/)
  assert.equal(d.situacaoDaFila().sessao.id, s.id)
  await nega(d.iniciarSessao('fa'), /Resolva o aviso/)
  d.apagarCopia()
  assert.notEqual((await d.iniciarSessao('fa')).id, s.id)
  await outro.rpc('descartar_sessao', { p_sessao: d.situacaoDaFila().sessao.id })
  assert.equal((await d.inicioAluno()).emAndamento, null) // nada por enviar: vale o banco
})

test('a cópia do treino é de quem treinou: outra pessoa no aparelho não a vê, e ela volta depois', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fa')
  cairRede(true)
  await d.registrarSerie(s.id, 'fa1', 1, { carga: 60, repeticoes: 5, feita: true })
  cairRede(false)
  // A saída acontece antes de qualquer novo envio.
  await d.sair()
  await como('bruno')
  assert.equal(d.situacaoDaFila().sessao, null)
  await como('ana')
  await d.tentarEnviar()
  assert.equal((await d.obterSessao(s.id)).series[0].carga, 60)
})

test('descartar apaga só o treino em andamento', async () => {
  await como('ana')
  const s = await d.iniciarSessao('fa')
  await d.descartarSessao(s.id)
  assert.equal((await d.inicioAluno()).emAndamento, null)
  assert.equal(await evolucaoDe('ana'), 5)
})

test('feedback respondido chega ao aluno e sai dos pendentes; a lista avisa quando há mais', async () => {
  await como('paula')
  assert.deepEqual(nomes((await d.listarFeedbacks({ pendentes: true })).lista), ['s-ana-2', 's-bruno-8'])
  const parte = await d.listarFeedbacks({ limite: 3 })
  assert.deepEqual([parte.lista.length, parte.mais], [3, true])
  await nega(d.responderFeedback(id['s-ana-2'], '  '), /resposta/i)
  await d.responderFeedback(id['s-ana-2'], 'Reduza a carga.')
  const resumo = await d.resumoPersonal()
  assert.deepEqual([resumo.semResposta, resumo.alunosAtivos], [1, 3])
  await como('ana')
  assert.equal((await d.inicioAluno()).ultimaResposta.resposta, 'Reduza a carga.')
})

test('aluno arquivado sai das listas e volta com o histórico', async () => {
  await como('paula')
  await d.definirAtivo(id.ana, false)
  assert.deepEqual(nomes(await d.listarAlunos()), ['bruno', 'caio'])
  assert.deepEqual(nomes(await d.listarAlunos({ arquivados: true })), ['ana'])
  assert.ok((await d.listarFeedbacks()).lista.every((f) => f.nomeAluno !== 'Ana Aluna'))
  await d.definirAtivo(id.ana, true)
  assert.equal(await evolucaoDe('ana'), 5)
})

test('e-mail inválido ou repetido é recusado; aluno novo fica vinculado e sem conta', async () => {
  await como('paula')
  await nega(d.salvarPessoa({ nome: 'Z', email: 'sem-arroba' }), /e-mail/i)
  await nega(d.salvarPessoa({ nome: 'Z', email: p.email('ELIS').toUpperCase() }), /já existe/i)
  await nega(d.salvarPessoa({ nome: ' ', email: p.email('z') }), /nome/i)
  const z = await d.obterAluno((await d.salvarPessoa({ nome: 'Zeca', email: p.email('z') })).id)
  assert.deepEqual([z.nome, z.conta.texto], ['Zeca', 'Sem convite'])
  await d.gerarConvite(z.id)
  assert.match((await d.obterAluno(z.id)).conta.texto, /^Convite até/)
})

test('trocar vínculo passa o histórico para o novo personal', async () => {
  await como('gestao')
  await nega(d.trocarVinculo(id.ana, id.bruno), /personal/i)
  await d.trocarVinculo(id.ana, id.otavio)
  const [ana] = await d.listarPessoas({ busca: p.email('ana') })
  assert.deepEqual([ana.personalId, ana.conta.texto], [id.otavio, 'Conta ativa'])
  await como('otavio')
  assert.equal(await evolucaoDe('ana'), 5)
  await d.salvarRascunho(await d.obterRotina(id['r-ana']))
  await como('paula')
  assert.equal(await evolucaoDe('ana'), 0)
  await nega(d.obterRotina(id['r-ana']))
})

test('personal desativado: alunos ficam sem personal e continuam treinando', async () => {
  const meus = async (f) => nomes(await d.listarPessoas({ busca: p.sufixo, ...f }))
  await como('gestao')
  assert.deepEqual(await meus({ semVinculo: true }), ['duda'])
  await d.definirAtivo(id.paula, false)
  assert.deepEqual(await meus({ semVinculo: true }), ['ana', 'bruno', 'caio', 'duda'])
  await como('ana')
  assert.ok((await d.iniciarSessao('fa')).id)
})

test('perder o acesso com o app aberto: explica e sai, em vez de mostrar lista vazia', async () => {
  await como('paula')
  await servico.from('perfis').update({ ativo: false }).eq('id', id.paula)
  await nega(d.listarAlunos(), /não está ativo/)
  assert.equal(await d.usuarioAtual(), null)
  assert.match(d.motivoDaSaida(), /não está ativo/)

  await como('otavio')
  await servico.from('perfis').update({ ativo: false }).eq('id', id.otavio)
  await nega(d.favoritar('leg-press', true), /não está ativo/)
  assert.equal(await d.usuarioAtual(), null)
})

test('exercícios: busca sem acento, favoritos e o que cada um pode editar', async () => {
  await como('paula')
  const novo = await d.salvarExercicio({ nome: 'Remada da Paula', grupo: 'Costas', equipamento: 'Barra', instrucoes: 'Teste' })
  await nega(d.salvarExercicio({ nome: 'x', grupo: '', equipamento: '' }), /grupo muscular/)
  assert.deepEqual((await d.listarExercicios({ busca: 'REMADA DA' })).map((e) => e.editavel), [true])
  assert.ok((await d.listarExercicios({ busca: 'triceps' })).every((e) => !e.editavel))
  await d.favoritar(novo.id, true)
  await d.favoritar(novo.id, true)
  assert.equal((await d.listarExercicios({ favoritos: true })).length, 2)
  await d.arquivarExercicio(novo.id)
  assert.equal((await d.listarExercicios({ busca: 'da Paula' })).length, 0)
  await como('gestao')
  assert.ok((await d.listarExercicios()).every((e) => e.editavel))
})

test('mais de 1000 treinos: nada some do histórico nem das contagens', async () => {
  const modelo = { aluno_id: id.caio, versao_id: id['v-r-ana'], treino_id: 'fa', nome_treino: 'A', dia: '2020-01-01', series: [], esforco: 3 }
  const linhas = Array.from({ length: 1100 }, (_, i) => ({ ...modelo, inicio: new Date(Date.UTC(2020, 0, 1) + i * 3600000), fim: new Date(Date.UTC(2020, 0, 1) + i * 3600000 + 1) }))
  assert.equal((await servico.from('sessoes').insert(linhas)).error, null)
  await como('paula')
  assert.equal(await evolucaoDe('caio'), 1100)
  assert.equal((await d.relatorioFrequencia('2020-01-01', '2020-01-01'))[0].treinos, 1100)
})
