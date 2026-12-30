// Seção 4 do desenho: convite, ativação, senha e cancelamento, direto no serviço de login.
import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { linkDoEmail, novoCliente, pessoas, servico } from './apoio.js'
import { SENHA_TESTE } from '../scripts/semente.js'

let p, paula, gestao
before(async () => { p = await pessoas(); [paula, gestao] = await Promise.all([p.cliente('paula'), p.cliente('gestao')]) })
after(() => p.remover())

const ok = ({ data, error }) => { assert.equal(error, null); return data }
const cadastrar = async (nome, por = paula, extra = {}) => ok(await por.rpc('salvar_pessoa', { p_id: null, p_nome: nome, p_email: p.email(nome), ...extra }))
const convidar = async (perfil, por = paula) => ok(await por.rpc('gerar_convite', { p_perfil: perfil })).codigo
const criarConta = async (email, convite, senha = SENHA_TESTE) => {
  const { data, error } = await novoCliente().auth.signUp({ email, password: senha, options: { data: convite === undefined ? {} : { convite } } })
  return error ? error.message : data.user && 'criada'
}
const situacao = async (codigo) => ok(await novoCliente().rpc('ver_convite', { p_codigo: codigo }))
const perfil = async (id) => (await servico.from('perfis').select('*').eq('id', id).maybeSingle()).data

test('convite certo: mostra a pessoa, cria a conta e só entra depois de confirmar o e-mail', async () => {
  const id = await cadastrar('nova')
  const codigo = await convidar(id)
  assert.deepEqual(await situacao(codigo), { situacao: 'valido', nome: 'nova', email: p.email('nova') })
  assert.equal(await criarConta(p.email('nova'), codigo), 'criada')
  assert.deepEqual(await situacao(codigo), { situacao: 'usado' })
  const c = novoCliente()
  const login = () => c.auth.signInWithPassword({ email: p.email('nova'), password: SENHA_TESTE })
  assert.equal((await login()).error.code, 'email_not_confirmed')
  ok(await c.auth.verifyOtp({ token_hash: await linkDoEmail(p.email('nova'), 'confirmar'), type: 'email' }))
  ok(await login())
  assert.deepEqual(ok(await c.from('perfis').select('id, papel')), [{ id, papel: 'aluno' }])
})

test('sem convite válido nenhuma conta é criada', async () => {
  const id = await cadastrar('alvo')
  const codigo = await convidar(id)
  const nega = async (email, convite) => assert.equal(await criarConta(email, convite), 'convite_invalido')
  await nega(p.email('estranho'), undefined)
  await nega(p.email('alvo'), undefined)
  await nega(p.email('alvo'), 'codigo-errado')
  await nega(p.email('outro'), codigo)

  await servico.from('convites').update({ validade: new Date(Date.now() - 1000) }).eq('perfil_id', id)
  assert.deepEqual(await situacao(codigo), { situacao: 'vencido' })
  await nega(p.email('alvo'), codigo)

  const novo = await convidar(id)
  assert.deepEqual(await situacao(codigo), { situacao: 'invalido' })
  await nega(p.email('alvo'), codigo)

  ok(await paula.rpc('definir_ativo', { p_id: id, p_ativo: false }))
  assert.deepEqual(await situacao(novo), { situacao: 'invalido' })
  await nega(p.email('alvo'), novo)
  assert.match((await paula.rpc('gerar_convite', { p_perfil: id })).error.message, /Recupere o cadastro/)
  assert.equal((await perfil(id)).conta, null)
})

test('convite usado não cria segunda conta, e conta ativa não recebe convite nem troca de e-mail', async () => {
  const id = await cadastrar('unica')
  const codigo = await convidar(id)
  const respostas = await Promise.all([criarConta(p.email('unica'), codigo), criarConta(p.email('unica'), codigo)])
  assert.ok(respostas.includes('criada'))
  const { conta } = await perfil(id)
  await criarConta(p.email('unica'), codigo)
  assert.equal((await perfil(id)).conta, conta)

  // Sem confirmar o e-mail, a pessoa ainda pode ser corrigida e convidada de novo; a conta antiga some.
  ok(await paula.rpc('salvar_pessoa', { p_id: id, p_nome: 'unica', p_email: p.email('corrigida') }))
  const novo = await convidar(id)
  assert.ok((await servico.auth.admin.getUserById(conta)).error)
  assert.equal(await criarConta(p.email('corrigida'), novo), 'criada')
  ok(await novoCliente().auth.verifyOtp({ token_hash: await linkDoEmail(p.email('corrigida'), 'confirmar'), type: 'email' }))
  assert.match((await paula.rpc('gerar_convite', { p_perfil: id })).error.message, /já ativou/)
  assert.match((await paula.rpc('salvar_pessoa', { p_id: id, p_nome: 'x', p_email: p.email('trocado') })).error.message, /já está ativa/)
  ok(await paula.rpc('salvar_pessoa', { p_id: id, p_nome: 'Só o nome', p_email: '' }))
  assert.equal((await perfil(id)).email, p.email('corrigida'))
})

test('senha curta é recusada', async () => {
  const codigo = await convidar(await cadastrar('curta'))
  assert.match(await criarConta(p.email('curta'), codigo, 'curta1234'), /at least 10/)
})

test('recuperar a senha pelo link do e-mail', async () => {
  const c = novoCliente()
  ok(await c.auth.resetPasswordForEmail(p.email('bruno')))
  const codigo = await linkDoEmail(p.email('bruno'), 'nova-senha')
  ok(await c.auth.verifyOtp({ token_hash: codigo, type: 'recovery' }))
  ok(await c.auth.updateUser({ password: 'outra-senha-boa' }))
  assert.equal((await novoCliente().auth.verifyOtp({ token_hash: codigo, type: 'recovery' })).error.code, 'otp_expired')
  assert.equal((await novoCliente().auth.signInWithPassword({ email: p.email('bruno'), password: SENHA_TESTE })).error.code, 'invalid_credentials')
  ok(await novoCliente().auth.signInWithPassword({ email: p.email('bruno'), password: 'outra-senha-boa' }))
  ok(await novoCliente().auth.resetPasswordForEmail(p.email('nao-existe'))) // mesma resposta: não revela quem tem conta
})

const conta = async (tabela, coluna, valor) => (await servico.from(tabela).select('*', { count: 'exact', head: true }).eq(coluna, valor)).count

test('aluno cancela: tudo dele some, e o e-mail fica livre', async () => {
  const { ana } = p.ids
  const antes = await perfil(ana)
  const c = await p.cliente('ana')
  ok(await c.rpc('cancelar_cadastro'))
  assert.equal(await perfil(ana), null)
  for (const [tabela, coluna] of [['vinculos', 'aluno_id'], ['rotinas', 'aluno_id'], ['versoes', 'aluno_id'], ['sessoes', 'aluno_id'], ['convites', 'perfil_id']]) assert.equal(await conta(tabela, coluna, ana), 0, tabela)
  assert.ok((await servico.auth.admin.getUserById(antes.conta)).error)
  assert.deepEqual(ok(await c.from('perfis').select('id')), [])
  assert.equal((await novoCliente().auth.signInWithPassword({ email: antes.email, password: SENHA_TESTE })).error.code, 'invalid_credentials')
  await cadastrar('ana')
})

test('personal cancela: some o que é dele; alunos seguem treinando, sem personal', async () => {
  const { otavio, elis } = p.ids
  const c = await p.cliente('otavio')
  const exercicio = ok(await c.rpc('salvar_exercicio', { p_id: null, p_nome: 'Dele', p_grupo: 'Costas', p_equipamento: 'Barra', p_instrucoes: '' }))
  const modelo = ok(await c.rpc('salvar_rotina', { p_id: null, p_revisao: null, p_aluno: null, p_nome: 'Modelo dele', p_treinos: [] }))
  ok(await c.rpc('responder_feedback', { p_sessao: p.ids['s-elis-1'], p_texto: 'Boa!' }))
  ok(await c.rpc('cancelar_cadastro'))
  assert.equal(await perfil(otavio), null)
  assert.deepEqual([await conta('exercicios', 'id', exercicio), await conta('rotinas', 'id', modelo.id), await conta('vinculos', 'aluno_id', elis), await conta('rotinas', 'aluno_id', elis)], [0, 0, 0, 1])
  const aluna = await p.cliente('elis')
  assert.equal(ok(await aluna.from('sessoes').select('resposta').single()).resposta, 'Boa!')
  assert.ok(ok(await aluna.rpc('iniciar_sessao', { p_treino: 'fa', p_dia: new Date().toISOString().slice(0, 10) })).id)
})

test('cancelar exige senha recente', async () => {
  // Entrar pelo link do e-mail não vale como senha.
  const c = novoCliente()
  ok(await c.auth.resetPasswordForEmail(p.email('caio')))
  ok(await c.auth.verifyOtp({ token_hash: await linkDoEmail(p.email('caio'), 'nova-senha'), type: 'recovery' }))
  assert.match((await c.rpc('cancelar_cadastro')).error.message, /Confirme sua senha/)
  assert.ok(await perfil(p.ids.caio))
})

test('a última administração não cancela', async () => {
  // Outras administrações do banco (as do dono e de outros testes) ficam de fora só durante esta conferência.
  const { rows } = await emTransacao(`
    update public.perfis set ativo = false where papel = 'admin' and id <> '${p.ids.gestao}';
    select set_config('request.jwt.claims', json_build_object('sub', conta, 'amr', json_build_array(json_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint)))::text, true) from public.perfis where id = '${p.ids.gestao}';
    select public.cancelar_cadastro();`)
  assert.match(rows, /última conta de administração/)
  assert.ok(await perfil(p.ids.gestao))
})
// Roda no banco e desfaz tudo no fim, mesmo que dê certo.
async function emTransacao(sql) {
  const { spawnSync } = await import('node:child_process')
  const r = spawnSync('docker', ['exec', '-i', 'supabase_db_meu-treino', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q'], { input: `begin;${sql}\nrollback;`, encoding: 'utf8' })
  return { rows: r.stdout + r.stderr }
}
