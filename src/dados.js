// Único ponto de acesso a dados. Quem decide o que cada pessoa alcança é o banco (supabase/migrations).
import { createClient } from '@supabase/supabase-js'
import { ErroApp, ErroConexao, ErroConflito } from './erros.js'
import { criarFila } from './fila.js'
import * as r from './regras.js'

export { ErroApp, ErroConexao, ErroConflito }
const exige = (condicao, mensagem) => { if (!condicao) throw new ErroApp(mensagem) }
const SEM_ACESSO = 'Você não tem acesso a esta informação, ou ela foi removida.'
const INATIVO = 'Seu cadastro não está ativo. Fale com quem cadastrou você.'

const env = import.meta.env ?? process.env // nos testes não há Vite
if (!env.VITE_SUPABASE_URL) throw new Error('Banco não configurado. Rode: npm run banco')
const banco = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { detectSessionInUrl: false },
  db: { retry: false }, // as telas já oferecem "Tentar de novo"; repetir em silêncio só atrasa o aviso
  global: { fetch: (url, opcoes) => fetch(url, { ...opcoes, signal: opcoes?.signal ?? AbortSignal.timeout(15000) }) },
})

// ---- chamadas
const FORA_DO_AR = [0, 429, 502, 503, 504]
async function pedir(consulta) {
  const { data, error, status, count } = await consulta
  if (!error) return count ?? data
  if (FORA_DO_AR.includes(status)) throw new ErroConexao()
  if (error.code === 'MT409') throw new ErroConflito(error.message)
  if (error.code === 'MT403') { await perderAcesso(); throw new ErroApp(INATIVO) }
  if (error.code === 'P0001') throw new ErroApp(error.message)
  if (error.code === '22P02') throw new ErroApp(SEM_ACESSO) // endereço com um id que não existe
  if (status === 401 || error.code === '42501') throw new ErroConexao('Sua sessão terminou. Entre de novo para continuar.')
  throw Object.assign(new Error(error.message), { code: error.code })
}
const agir = (funcao, argumentos) => pedir(banco.rpc(funcao, argumentos))

// O servidor devolve no máximo 1000 linhas por vez; aqui vêm todas.
async function tudo(consulta) {
  const linhas = []
  for (;;) {
    const parte = await pedir(consulta().range(linhas.length, linhas.length + 999))
    linhas.push(...parte)
    if (parte.length < 1000) break
  }
  if (!linhas.length) await exigirAtivo() // lista vazia também é o que recebe quem perdeu o acesso
  return linhas
}
const uma = async (consulta) => { const [linha] = await pedir(consulta.limit(1)); if (!linha) { await exigirAtivo(); throw new ErroApp(SEM_ACESSO) } return linha }

const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const contem = (texto, busca = '') => semAcento(texto).includes(semAcento(busca.trim()))
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')

// ---- conta
const ERROS_DE_LOGIN = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  weak_password: 'Use uma senha com 10 caracteres ou mais.',
  same_password: 'Escolha uma senha diferente da atual.',
  otp_expired: 'Este link venceu ou já foi usado.',
  over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos e tente de novo.',
  over_email_send_rate_limit: 'Já enviamos um e-mail há pouco. Espere um minuto e tente de novo.',
}
async function autenticar(chamada) {
  const { data, error } = await chamada
  if (!error) return data
  if (error.name === 'AuthRetryableFetchError') throw new ErroConexao()
  if (error.message === 'convite_invalido') throw new ErroApp('Este convite não vale mais. Peça outro link a quem convidou você.')
  if (ERROS_DE_LOGIN[error.code]) throw Object.assign(new ErroApp(ERROS_DE_LOGIN[error.code]), { code: error.code })
  throw error
}

let eu = null // { id, nome, email, papel }
let fila = null // só para aluno
let motivo = '' // por que a pessoa foi levada à tela de entrada

async function meuPerfil() {
  const { data: { session } } = await banco.auth.getSession()
  if (!session) return null
  return (await pedir(banco.from('perfis').select('id, nome, email, papel').eq('conta', session.user.id)))[0] ?? null
}
async function esquecer() {
  usarFila(null)
  eu = null
  await banco.auth.signOut({ scope: 'local' })
}
async function perderAcesso() { motivo = INATIVO; await esquecer() }
async function exigirAtivo() { if (!await meuPerfil()) { await perderAcesso(); throw new ErroApp(INATIVO) } }

export async function usuarioAtual() {
  const { data: { session } } = await banco.auth.getSession()
  if (!session) { usarFila(null); eu = null; return null }
  const perfil = await meuPerfil()
  if (!perfil) { await perderAcesso(); return null }
  if (eu?.id !== perfil.id) usarFila(perfil)
  eu = perfil
  return perfil
}
export async function entrar(email, senha) {
  exige(email.trim() && senha, 'Informe o e-mail e a senha.')
  try { await autenticar(banco.auth.signInWithPassword({ email: email.trim(), password: senha })) } catch (erro) {
    if (erro.code !== 'email_not_confirmed') throw erro
    await autenticar(banco.auth.resend({ type: 'signup', email: email.trim() }))
    throw new ErroApp('Falta confirmar seu e-mail. Enviamos outro link agora.')
  }
  const perfil = await usuarioAtual()
  motivo = ''
  exige(perfil, INATIVO)
  return perfil
}
export const sair = async () => { motivo = ''; await esquecer() }
export const motivoDaSaida = () => motivo
// Avisa quando outra pessoa entra, ou a atual sai, nesta ou em outra aba.
export function aoMudarConta(avisar) {
  let atual
  const { data } = banco.auth.onAuthStateChange((_, sessao) => {
    const id = sessao?.user.id ?? null
    if (id === atual) return
    atual = id
    setTimeout(avisar) // o Supabase não aceita novas chamadas de dentro deste aviso
  })
  return () => data.subscription.unsubscribe()
}

export const verConvite = (codigo) => agir('ver_convite', { p_codigo: codigo })
export const criarConta = async (email, senha, codigo) => {
  exige(senha.length >= 10, ERROS_DE_LOGIN.weak_password)
  return autenticar(banco.auth.signUp({ email, password: senha, options: { data: { convite: codigo } } }))
}
export const confirmarEmail = (codigo) => autenticar(banco.auth.verifyOtp({ token_hash: codigo, type: 'email' }))
export const pedirNovaSenha = async (email) => {
  exige(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), 'Informe um e-mail válido.')
  return autenticar(banco.auth.resetPasswordForEmail(email.trim()))
}
let linkAberto // o link só pode ser aberto uma vez; se a senha for recusada, a pessoa tenta outra com ele já aberto
export async function trocarSenha(codigo, senha) {
  exige(senha.length >= 10, ERROS_DE_LOGIN.weak_password)
  if (linkAberto !== codigo) await autenticar(banco.auth.verifyOtp({ token_hash: codigo, type: 'recovery' }))
  linkAberto = codigo
  await autenticar(banco.auth.updateUser({ password: senha }))
}
export async function cancelarCadastro(senha) {
  exige(senha, 'Informe a senha.')
  try { await autenticar(banco.auth.signInWithPassword({ email: eu.email, password: senha })) } catch (erro) {
    throw erro.code === 'invalid_credentials' ? new ErroApp('Senha incorreta.') : erro
  }
  await agir('cancelar_cadastro')
  fila?.apagar()
  motivo = 'Seu cadastro foi cancelado e seus dados foram apagados.'
  await esquecer()
}

// ---- pessoas
const semanaAtual = () => { const hoje = r.diaLocal(); return { p_de: r.inicioDaSemana(hoje), p_ate: hoje } }
const paraAluno = (a) => ({
  id: a.id, nome: a.nome, email: a.email, ativo: a.ativo, ultimoTreino: a.ultimo_treino, temRotina: a.tem_rotina, treinosNoPeriodo: a.treinos_no_periodo,
  diasParado: r.diasEntre(a.ultimo_treino ?? r.diaLocal(new Date(a.criado_em)), r.diaLocal()),
  conta: r.situacaoConta({ conta: a.conta, ativadaEm: a.ativada_em, conviteAte: a.convite_ate }),
})
const todosAlunos = async (periodo = semanaAtual()) => (await tudo(() => banco.rpc('resumo_alunos', periodo).order('id'))).map(paraAluno).sort(porNome)

export const listarAlunos = async ({ busca, arquivados = false } = {}) => (await todosAlunos()).filter((a) => a.ativo !== arquivados && contem(`${a.nome} ${a.email}`, busca))
export const obterAluno = async (id) => paraAluno(await uma(banco.rpc('resumo_alunos', semanaAtual()).eq('id', id)))
export const salvarPessoa = async ({ id, nome, email, papel, personalId }) => ({ id: await agir('salvar_pessoa', { p_id: id ?? null, p_nome: nome, p_email: email ?? '', p_papel: papel ?? null, p_personal: personalId || null }) })
export const definirAtivo = (id, ativo) => agir('definir_ativo', { p_id: id, p_ativo: ativo })
export const gerarConvite = (id) => agir('gerar_convite', { p_perfil: id })

export async function resumoPersonal() {
  const [todos, semResposta] = await Promise.all([todosAlunos(), pedir(feedbacks('id, perfis!inner(id)', { pendentes: true }, { count: 'exact', head: true }))])
  const alunos = todos.filter((a) => a.ativo)
  return {
    alunosAtivos: alunos.length,
    treinosNaSemana: alunos.reduce((t, a) => t + a.treinosNoPeriodo, 0),
    semResposta,
    atencao: alunos.filter((a) => !a.temRotina || a.diasParado >= 5).sort((a, b) => b.diasParado - a.diasParado),
  }
}

// ---- rotinas
const ROTINA = 'id, personalId:personal_id, alunoId:aluno_id, nome, treinos, alterada, arquivada, revisao, versoes(numero, publicadaEm:publicada_em)'
const paraRotina = ({ versoes, ...rotina }) => ({ ...rotina, versao: versoes.toSorted((a, b) => b.numero - a.numero)[0] ?? null })

export const listarModelos = async () => (await tudo(() => banco.from('rotinas').select(ROTINA).is('aluno_id', null).order('id'))).map(paraRotina).sort(porNome)
export const listarRotinas = async (alunoId) => (await tudo(() => banco.from('rotinas').select(ROTINA).eq('aluno_id', alunoId).order('criada_em', { ascending: false }))).map(paraRotina)
export const obterRotina = async (id) => paraRotina(await uma(banco.from('rotinas').select(ROTINA).eq('id', id)))
export const salvarRascunho = async ({ id, revisao, alunoId, nome, treinos }) =>
  paraRotina(await pedir(banco.rpc('salvar_rotina', { p_id: id ?? null, p_revisao: revisao ?? null, p_aluno: alunoId ?? null, p_nome: nome, p_treinos: treinos }).select(ROTINA).single()))
export async function copiarRotina(id, alunoId = null) {
  const origem = await obterRotina(id)
  const nome = alunoId === origem.alunoId ? `${origem.nome} (cópia)`.slice(0, 80) : origem.nome.replace(/^Modelo: /, '')
  return salvarRascunho({ alunoId, nome, treinos: origem.treinos })
}
export const excluirModelo = (id) => agir('excluir_modelo', { p_id: id })
export async function publicarRotina({ id, revisao, nome, treinos, alunoId }) {
  const erros = alunoId ? r.validarRotina({ nome, treinos }) : []
  exige(!erros.length, erros.join(' '))
  await agir('publicar_rotina', { p_id: id, p_revisao: revisao })
  return obterRotina(id)
}

// ---- exercícios
export async function listarExercicios({ busca, grupo, equipamento, favoritos } = {}) {
  const [todos, marcados] = await Promise.all([
    tudo(() => banco.from('exercicios').select('id, nome, grupo, equipamento, instrucoes, criadoPor:criado_por').eq('ativo', true).order('id')),
    eu.papel === 'personal' ? pedir(banco.from('favoritos').select('exercicio_id')) : [],
  ])
  const meus = new Set(marcados.map((f) => f.exercicio_id))
  const dono = eu.papel === 'admin' ? null : eu.id
  return todos
    .filter((e) => contem(e.nome, busca) && (!grupo || e.grupo === grupo) && (!equipamento || e.equipamento === equipamento) && (!favoritos || meus.has(e.id)))
    .map((e) => ({ ...e, favorito: meus.has(e.id), editavel: e.criadoPor === dono }))
    .sort(porNome)
}
export const salvarExercicio = async ({ id, nome, grupo, equipamento, instrucoes = '' }) =>
  ({ id: await agir('salvar_exercicio', { p_id: id ?? null, p_nome: nome, p_grupo: grupo, p_equipamento: equipamento, p_instrucoes: instrucoes }) })
export const arquivarExercicio = (id) => agir('arquivar_exercicio', { p_id: id })
export const favoritar = (id, sim) => agir('favoritar', { p_exercicio: id, p_sim: sim })

// ---- treino do aluno
const SESSAO = 'id, alunoId:aluno_id, versaoId:versao_id, treinoId:treino_id, nomeTreino:nome_treino, dia, inicio, fim, series, esforco, comentario, resposta, respondidaEm:respondida_em'
const comTreino = ({ versao, ...s }) => ({ ...s, treino: versao.treinos.find((t) => t.id === s.treinoId) })
const enviar = (sessaoId, e) => (e.tipo === 'fim'
  ? agir('finalizar_sessao', { p_sessao: sessaoId, p_esforco: e.esforco, p_comentario: e.comentario, p_fim: e.fim })
  : agir('registrar_serie', { p_sessao: sessaoId, p_item: e.itemId, p_numero: e.numero, p_carga: e.carga, p_repeticoes: e.repeticoes, p_feita: e.feita }))

// Situação da fila, para as telas acompanharem com useSyncExternalStore.
const VAZIA = { pendentes: 0, semConexao: false, recusa: null, sessao: null }
let situacao = VAZIA
const ouvintes = new Set()
const avisarFila = () => { situacao = fila?.estado() ?? VAZIA; for (const f of ouvintes) f() }
export const situacaoDaFila = () => situacao
export const ouvirFila = (f) => { ouvintes.add(f); return () => ouvintes.delete(f) }

let tentativa
function usarFila(perfil) {
  clearInterval(tentativa)
  fila = perfil?.papel === 'aluno' ? criarFila({
    chave: `meu-treino:treino:${perfil.id}`, armazem: localStorage, enviar, aoMudar: avisarFila,
    travar: (f) => (globalThis.navigator?.locks ? navigator.locks.request('meu-treino:envio', f) : f()),
  }) : null
  avisarFila()
  if (fila && globalThis.window) tentativa = setInterval(() => { if (situacao.semConexao) tentarEnviar() }, 10000)
  tentarEnviar()
}
export const tentarEnviar = async () => { if (fila?.estado().pendentes) await fila.enviarTudo() }
export const apagarCopia = () => fila.apagar()
if (globalThis.window) {
  addEventListener('online', tentarEnviar)
  addEventListener('storage', avisarFila)
}

export async function inicioAluno() {
  await tentarEnviar()
  const local = fila.atual()
  const emAndamento = local && !local.fim ? local : null
  try {
    const [[versao], feitas, [aberta]] = await Promise.all([
      pedir(banco.from('versoes').select('id, rotinaId:rotina_id, numero, nome, treinos').order('publicada_em', { ascending: false }).limit(1)),
      tudo(() => banco.from('sessoes').select('id, dia, treinoId:treino_id, nomeTreino:nome_treino, resposta, versao:versoes(rotinaId:rotina_id)').not('fim', 'is', null).order('inicio', { ascending: false }).order('id')),
      pedir(banco.from('sessoes').select(SESSAO).is('fim', null).limit(1)),
    ])
    // Sem nada por enviar, vale o banco: o treino pode ter sido finalizado ou descartado em outro aparelho.
    const { pendentes } = fila.estado()
    if (local && !pendentes && local.id !== aberta?.id) fila.apagar()
    const ultimo = versao && feitas.find((s) => s.versao.rotinaId === versao.rotinaId)
    return {
      versao: versao ?? null, proximo: versao ? r.proximoTreino(versao.treinos, ultimo?.treinoId) : null,
      emAndamento: pendentes ? emAndamento : aberta ?? null,
      dias: feitas.map((s) => s.dia), ultimaResposta: feitas.find((s) => s.resposta) ?? null,
    }
  } catch (erro) {
    if (!(erro instanceof ErroConexao) || !local) throw erro
    return { versao: null, proximo: null, emAndamento, dias: [], ultimaResposta: null, semConexao: true }
  }
}
export async function iniciarSessao(treinoId) {
  await tentarEnviar()
  const { pendentes, recusa } = fila.estado()
  exige(!pendentes, recusa ? 'O treino anterior não foi aceito pelo servidor. Resolva o aviso antes de começar outro.' : 'O treino anterior ainda não foi enviado. Conecte à internet para enviar antes de começar outro.')
  const { id } = await agir('iniciar_sessao', { p_treino: treinoId, p_dia: r.diaLocal() })
  return obterSessao(id)
}
export async function obterSessao(id) {
  const local = fila?.atual()
  const nossa = local?.id === id
  if (nossa && fila.estado().pendentes) return local
  try {
    const sessao = comTreino(await uma(banco.from('sessoes').select(`${SESSAO}, versao:versoes(treinos)`).eq('id', id)))
    if (fila && !sessao.fim) fila.abrir(sessao)
    return sessao
  } catch (erro) {
    if (erro instanceof ErroConexao && nossa) return local
    throw erro
  }
}
const exigeAberta = (id) => { const s = fila.atual(); exige(s?.id === id && !s.fim, 'Este treino já foi finalizado ou descartado.'); return s }
// Grava no aparelho e devolve na hora; o envio segue por conta própria.
export async function registrarSerie(id, itemId, numero, { carga, repeticoes, feita }) {
  const s = exigeAberta(id)
  exige(s.series.some((x) => x.itemId === itemId && x.numero === numero), 'Série não encontrada.')
  exige(carga === null || (carga >= 0 && carga <= 1000), 'Informe a carga em kg, de 0 a 1000.')
  exige(repeticoes === null ? !feita : Number.isInteger(repeticoes) && repeticoes > 0 && repeticoes <= 1000, 'Informe as repetições em número inteiro.')
  fila.serie(itemId, numero, { carga, repeticoes, feita })
  tentarEnviar()
}
export async function finalizarSessao(id, { esforco, comentario = '' }) {
  exigeAberta(id)
  exige(Number.isInteger(esforco) && esforco >= 1 && esforco <= 5, 'Escolha o esforço de 1 a 5.')
  fila.finalizar({ esforco, comentario: comentario.trim().slice(0, 1000) })
  await fila.enviarTudo()
  return { enviado: !fila.estado().pendentes }
}
export async function descartarSessao(id) {
  await agir('descartar_sessao', { p_sessao: id })
  if (fila.atual()?.id === id) fila.apagar()
}

// ---- acompanhamento
const feedbacks = (colunas, { pendentes }, opcoes) => {
  const q = banco.from('sessoes').select(colunas, opcoes).not('fim', 'is', null).eq('perfis.ativo', true)
  return pendentes ? q.neq('comentario', '').eq('resposta', '') : q
}
export const historico = (alunoId) => tudo(() => banco.from('sessoes').select(SESSAO).eq('aluno_id', alunoId).not('fim', 'is', null).order('inicio', { ascending: false }).order('id'))
export async function listarFeedbacks({ pendentes = false, limite = 50 } = {}) {
  const linhas = await pedir(feedbacks(`${SESSAO}, perfis!inner(nome)`, { pendentes }).order('fim', { ascending: false }).order('id').limit(limite + 1))
  if (!linhas.length) await exigirAtivo()
  return { lista: linhas.slice(0, limite).map(({ perfis, ...s }) => ({ ...s, nomeAluno: perfis.nome })), mais: linhas.length > limite }
}
export const responderFeedback = async (id, texto) => { exige(texto.trim(), 'Escreva a resposta.'); return agir('responder_feedback', { p_sessao: id, p_texto: texto }) }
export async function relatorioFrequencia(de, ate) {
  exige(de && ate && de <= ate, 'A data inicial precisa ser anterior à final.')
  return (await todosAlunos({ p_de: de, p_ate: ate })).filter((a) => a.ativo).map((a) => ({ id: a.id, nome: a.nome, treinos: a.treinosNoPeriodo })).sort((a, b) => b.treinos - a.treinos)
}

// ---- administração: cadastro e vínculos, nunca treinos
const todasPessoas = async () => (await tudo(() => banco.from('perfis')
  .select('id, nome, email, papel, ativo, conta, ativadaEm:ativada_em, convites!convites_perfil_id_fkey(validade, usado_em), vinculos!vinculos_aluno_id_fkey(personalId:personal_id)')
  .neq('papel', 'admin').is('vinculos.fim', null).order('id')))
  .map(({ convites, vinculos, conta, ativadaEm, ...p }) => ({ ...p, personalId: vinculos[0]?.personalId ?? null, conta: r.situacaoConta({ conta, ativadaEm, conviteAte: convites && !convites.usado_em ? convites.validade : null }) }))
const semPersonal = (p) => p.papel === 'aluno' && p.ativo && !p.personalId

export async function resumoAdmin() {
  const pessoas = await todasPessoas()
  const ativos = (papel) => pessoas.filter((p) => p.papel === papel && p.ativo).length
  return { personais: ativos('personal'), alunos: ativos('aluno'), semPersonal: pessoas.filter(semPersonal).length }
}
export const listarPessoas = async ({ papel, busca, semVinculo } = {}) => (await todasPessoas())
  .filter((p) => (!papel || p.papel === papel) && contem(`${p.nome} ${p.email}`, busca) && (!semVinculo || semPersonal(p))).sort(porNome)
export const trocarVinculo = (alunoId, personalId) => agir('trocar_vinculo', { p_aluno: alunoId, p_personal: personalId || null })
