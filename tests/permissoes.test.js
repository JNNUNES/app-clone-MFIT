// Seção 7 do desenho: cada perfil chama o banco direto, sem as telas.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { novoCliente, pessoas, servico } from './apoio.js'

let p, id, quem
before(async () => {
  p = await pessoas()
  id = p.ids
  quem = Object.fromEntries(await Promise.all(['ana', 'elis', 'paula', 'otavio', 'gestao'].map(async (n) => [n, await p.cliente(n)])))
  quem.ninguem = novoCliente()
})
after(() => p.remover())

const nomeDe = (uuid) => Object.keys(id).find((k) => id[k] === uuid) ?? uuid
const ler = async (nome, tabela, coluna, filtrar = (q) => q) => {
  const { data, error } = await filtrar(quem[nome].from(tabela).select(coluna))
  return error ? error.code : [...new Set(data.map((x) => nomeDe(x[coluna])))].sort()
}
const daqui = (coluna) => (q) => q.in(coluna, Object.values(id))
const chamar = async (nome, funcao, args) => { const { data, error } = await quem[nome].rpc(funcao, args); return { data, erro: error && `${error.code} ${error.message}` } }
const nega = async (nome, funcao, args, texto = /não tem acesso/) => assert.match((await chamar(nome, funcao, args)).erro ?? 'permitido', texto, `${nome}: ${funcao}`)

const LEITURA = {
  perfis: ['id', daqui('id'), { ana: ['ana'], elis: ['elis'], paula: ['ana', 'bruno', 'caio', 'paula'], otavio: ['elis', 'otavio'], gestao: ['ana', 'bruno', 'caio', 'duda', 'elis', 'gestao', 'otavio', 'paula'] }],
  convites: ['perfil_id', daqui('perfil_id'), { ana: [], elis: [], paula: ['ana', 'bruno', 'caio'], otavio: ['elis'], gestao: ['ana', 'bruno', 'caio', 'duda', 'elis', 'gestao', 'otavio', 'paula'] }],
  vinculos: ['aluno_id', daqui('aluno_id'), { ana: ['ana'], elis: ['elis'], paula: ['ana', 'bruno', 'caio'], otavio: ['elis'], gestao: ['ana', 'bruno', 'caio', 'elis'] }],
  favoritos: ['personal_id', undefined, { ana: [], elis: [], paula: ['paula'], otavio: [], gestao: [] }],
  rotinas: ['id', undefined, { ana: [], elis: [], paula: ['m-base', 'r-ana', 'r-bruno'], otavio: ['r-elis'], gestao: [] }],
  versoes: ['aluno_id', undefined, { ana: ['ana'], elis: ['elis'], paula: ['ana', 'bruno'], otavio: ['elis'], gestao: [] }],
  sessoes: ['aluno_id', undefined, { ana: ['ana'], elis: ['elis'], paula: ['ana', 'bruno'], otavio: ['elis'], gestao: [] }],
}
for (const [tabela, [coluna, filtro, esperado]] of Object.entries(LEITURA)) {
  test(`leitura de ${tabela}`, async () => {
    for (const [nome, linhas] of Object.entries(esperado)) assert.deepEqual(await ler(nome, tabela, coluna, filtro), linhas, nome)
    assert.equal(await ler('ninguem', tabela, coluna), '42501', 'sem entrar')
  })
}

test('exercícios: aluno não lê; o próprio de um personal é só dele', async () => {
  const { data: novo } = await chamar('paula', 'salvar_exercicio', { p_id: null, p_nome: 'Da Paula', p_grupo: 'Costas', p_equipamento: 'Barra', p_instrucoes: 'segredo da paula' })
  const contar = async (nome) => (await ler(nome, 'exercicios', 'id', (q) => q.in('id', [novo, 'leg-press']))).length
  assert.deepEqual([await contar('ana'), await contar('paula'), await contar('otavio'), await contar('gestao')], [0, 2, 1, 1])
  assert.equal(await ler('ninguem', 'exercicios', 'id'), '42501')
  await nega('otavio', 'salvar_exercicio', { p_id: novo, p_nome: 'x', p_grupo: 'Costas', p_equipamento: 'Barra', p_instrucoes: '' })
  await nega('gestao', 'arquivar_exercicio', { p_id: novo })
  await nega('paula', 'salvar_exercicio', { p_id: 'leg-press', p_nome: 'x', p_grupo: 'Costas', p_equipamento: 'Barra', p_instrucoes: '' })
  await nega('paula', 'arquivar_exercicio', { p_id: 'leg-press' })
  await nega('otavio', 'favoritar', { p_exercicio: novo, p_sim: true })
  await nega('ana', 'favoritar', { p_exercicio: 'leg-press', p_sim: true })

  // Citar o exercício alheio num rascunho não revela as instruções ao publicar.
  const treinos = [{ id: 'x', nome: 'X', itens: [{ id: 'i', exercicioId: novo, nomeExercicio: 'Palpite', series: [{ tipo: 'normal', repeticoes: '10', carga: null, descansoSeg: 60 }] }] }]
  const { data: rotina } = await chamar('otavio', 'salvar_rotina', { p_id: null, p_revisao: null, p_aluno: id.elis, p_nome: 'Espia', p_treinos: treinos })
  assert.equal((await chamar('otavio', 'publicar_rotina', { p_id: rotina.id, p_revisao: rotina.revisao })).erro, null)
  const { data } = await quem.elis.from('versoes').select('treinos').eq('rotina_id', rotina.id).single()
  assert.equal(data.treinos[0].itens[0].instrucoes, '')
})

test('o código do convite não é legível, nem o resumo dele', async () => {
  for (const nome of ['paula', 'gestao']) assert.equal(await ler(nome, 'convites', 'resumo'), '42501')
})

test('ninguém escreve direto nas tabelas', async () => {
  for (const [nome, c] of Object.entries(quem)) {
    for (const tabela of [...Object.keys(LEITURA), 'exercicios']) {
      const chave = tabela === 'convites' ? 'perfil_id' : tabela === 'favoritos' ? 'personal_id' : 'id'
      const tentativas = await Promise.all([c.from(tabela).insert({}), c.from(tabela).update({ [chave]: null }).not(chave, 'is', null), c.from(tabela).delete().not(chave, 'is', null)])
      for (const t of tentativas) assert.equal(t.error?.code, '42501', `${nome} em ${tabela}`)
    }
  }
})

test('versão publicada não muda nem com a chave de serviço', async () => {
  const { error } = await servico.from('versoes').update({ nome: 'x' }).eq('id', id['v-r-ana'])
  assert.match(error.message, /não pode ser alterada/)
})

test('personal não age sobre aluno, rotina ou treino de outro', async () => {
  await nega('paula', 'salvar_pessoa', { p_id: id.elis, p_nome: 'x', p_email: 'x@exemplo.test' })
  await nega('paula', 'salvar_pessoa', { p_id: id.otavio, p_nome: 'x', p_email: 'x@exemplo.test' })
  await nega('paula', 'salvar_pessoa', { p_id: id.paula, p_nome: 'x', p_email: 'x@exemplo.test' })
  await nega('paula', 'definir_ativo', { p_id: id.elis, p_ativo: false })
  await nega('paula', 'definir_ativo', { p_id: id.otavio, p_ativo: false })
  await nega('paula', 'gerar_convite', { p_perfil: id.elis })
  await nega('paula', 'trocar_vinculo', { p_aluno: id.elis, p_personal: id.paula })
  await nega('paula', 'salvar_rotina', { p_id: null, p_revisao: null, p_aluno: id.elis, p_nome: 'x', p_treinos: [] })
  await nega('paula', 'salvar_rotina', { p_id: id['r-elis'], p_revisao: 1, p_aluno: null, p_nome: 'x', p_treinos: [] })
  await nega('paula', 'publicar_rotina', { p_id: id['r-elis'], p_revisao: 1 })
  await nega('otavio', 'excluir_modelo', { p_id: id['m-base'] })
  await nega('paula', 'responder_feedback', { p_sessao: id['s-elis-1'], p_texto: 'oi' })
  assert.deepEqual((await chamar('paula', 'resumo_alunos', { p_de: '2000-01-01', p_ate: '2100-01-01' })).data.map((a) => nomeDe(a.id)).sort(), ['ana', 'bruno', 'caio'])
})

test('personal não registra treino, e não cria personal', async () => {
  await nega('paula', 'iniciar_sessao', { p_treino: 'fa', p_dia: new Date().toISOString().slice(0, 10) })
  await nega('paula', 'registrar_serie', { p_sessao: id['s-ana-2'], p_item: 'fa1', p_numero: 1, p_carga: 1, p_repeticoes: 1, p_feita: true })
  await nega('paula', 'finalizar_sessao', { p_sessao: id['s-ana-2'], p_esforco: 1, p_comentario: '', p_fim: null })
  await nega('paula', 'descartar_sessao', { p_sessao: id['s-ana-2'] })
  const { data } = await chamar('paula', 'salvar_pessoa', { p_id: null, p_nome: 'Tentativa', p_email: p.email('tentativa'), p_papel: 'admin' })
  assert.equal((await servico.from('perfis').select('papel').eq('id', data).single()).data.papel, 'aluno')
})

test('aluno só treina: não prescreve, não responde, não muda cadastro nem alcança treino alheio', async () => {
  await nega('ana', 'salvar_pessoa', { p_id: id.ana, p_nome: 'x', p_email: 'x@exemplo.test' })
  await nega('ana', 'definir_ativo', { p_id: id.ana, p_ativo: true })
  await nega('ana', 'trocar_vinculo', { p_aluno: id.ana, p_personal: id.otavio })
  await nega('ana', 'gerar_convite', { p_perfil: id.ana })
  await nega('ana', 'salvar_rotina', { p_id: null, p_revisao: null, p_aluno: id.ana, p_nome: 'x', p_treinos: [] })
  await nega('ana', 'publicar_rotina', { p_id: id['r-ana'], p_revisao: 1 })
  await nega('ana', 'responder_feedback', { p_sessao: id['s-ana-2'], p_texto: 'oi' })
  await nega('ana', 'salvar_exercicio', { p_id: null, p_nome: 'x', p_grupo: 'Peito', p_equipamento: 'Barra', p_instrucoes: '' })
  await nega('ana', 'registrar_serie', { p_sessao: id['s-elis-1'], p_item: 'fa1', p_numero: 1, p_carga: 1, p_repeticoes: 1, p_feita: true }, /não existe mais/)
  await nega('ana', 'descartar_sessao', { p_sessao: id['s-elis-1'] }, /não existe mais/)
  assert.deepEqual((await chamar('ana', 'resumo_alunos', { p_de: '2000-01-01', p_ate: '2100-01-01' })).data, [])
})

test('administração não alcança treinos e não mexe em outra administração', async () => {
  await nega('gestao', 'salvar_rotina', { p_id: id['r-ana'], p_revisao: 1, p_aluno: null, p_nome: 'x', p_treinos: [] })
  await nega('gestao', 'responder_feedback', { p_sessao: id['s-ana-2'], p_texto: 'oi' })
  await nega('gestao', 'definir_ativo', { p_id: id.gestao, p_ativo: false })
  await nega('gestao', 'gerar_convite', { p_perfil: id.gestao })
  await nega('gestao', 'salvar_pessoa', { p_id: null, p_nome: 'x', p_email: p.email('x'), p_papel: 'admin' }, /Escolha o perfil/)
  assert.deepEqual((await chamar('gestao', 'resumo_alunos', { p_de: '2000-01-01', p_ate: '2100-01-01' })).data, [])
})

test('sem entrar, nenhuma ação roda, e as funções internas não são alcançadas', async () => {
  for (const f of ['salvar_pessoa', 'definir_ativo', 'trocar_vinculo', 'resumo_alunos', 'salvar_exercicio', 'arquivar_exercicio', 'favoritar', 'salvar_rotina', 'publicar_rotina', 'excluir_modelo', 'iniciar_sessao', 'registrar_serie', 'finalizar_sessao', 'descartar_sessao', 'responder_feedback', 'gerar_convite', 'cancelar_cadastro']) {
    const { error } = await quem.ninguem.rpc(f, ARGS[f] ?? {})
    assert.equal(error?.code, '42501', f)
  }
  for (const c of [quem.ninguem, quem.ana]) assert.ok((await c.schema('privado').rpc('exigir_convite', { event: {} })).error)
})
const u = '00000000-0000-0000-0000-000000000000'
const ARGS = {
  salvar_pessoa: { p_id: null, p_nome: 'x', p_email: 'x' }, definir_ativo: { p_id: u, p_ativo: true }, trocar_vinculo: { p_aluno: u, p_personal: u }, resumo_alunos: { p_de: '2000-01-01', p_ate: '2000-01-01' },
  salvar_exercicio: { p_id: null, p_nome: 'x', p_grupo: 'x', p_equipamento: 'x', p_instrucoes: '' }, arquivar_exercicio: { p_id: 'x' }, favoritar: { p_exercicio: 'x', p_sim: true },
  salvar_rotina: { p_id: null, p_revisao: null, p_aluno: null, p_nome: 'x', p_treinos: [] }, publicar_rotina: { p_id: u, p_revisao: 1 }, excluir_modelo: { p_id: u }, iniciar_sessao: { p_treino: 'x', p_dia: '2000-01-01' },
  registrar_serie: { p_sessao: u, p_item: 'x', p_numero: 1, p_carga: 1, p_repeticoes: 1, p_feita: true }, finalizar_sessao: { p_sessao: u, p_esforco: 1, p_comentario: '', p_fim: null },
  descartar_sessao: { p_sessao: u }, responder_feedback: { p_sessao: u, p_texto: 'x' }, gerar_convite: { p_perfil: u },
}

test('desativada com a sessão aberta, a pessoa não lê nem grava mais nada', async () => {
  await servico.from('perfis').update({ ativo: false }).eq('id', id.otavio)
  for (const [tabela, [coluna]] of Object.entries(LEITURA)) assert.deepEqual(await ler('otavio', tabela, coluna), [], tabela)
  await nega('otavio', 'favoritar', { p_exercicio: 'leg-press', p_sim: true }, /não está ativo/)
  await servico.from('perfis').update({ ativo: true }).eq('id', id.otavio)
})
