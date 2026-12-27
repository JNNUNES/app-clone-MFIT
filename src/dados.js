// Único ponto de acesso a dados. Na fase 1 usa o navegador; na fase 2, o banco.
// As permissões aqui organizam as telas, mas não protegem os dados: eles ficam no próprio navegador.
import * as r from './regras.js'
import { semente } from './semente.js'

export const CHAVE = 'meu-treino:v1'
const CHAVE_USUARIO = 'meu-treino:usuario'
const COLECOES = ['usuarios', 'vinculos', 'exercicios', 'favoritos', 'rotinas', 'versoes', 'sessoes']

export class ErroApp extends Error {}
const exige = (condicao, mensagem = 'Você não tem acesso a esta informação.') => { if (!condicao) throw new ErroApp(mensagem) }

// shortcut: grava tudo a cada mudança, e com duas abas vale a última gravação; resolvido com o banco na fase 2.
function gravar(db) {
  try { localStorage.setItem(CHAVE, JSON.stringify(db)) } catch { throw new ErroApp('Não foi possível salvar neste navegador. Libere espaço e tente de novo.') }
  return db
}

function ler() {
  const bruto = localStorage.getItem(CHAVE)
  if (bruto === null) return gravar(semente())
  try {
    const db = JSON.parse(bruto)
    if (COLECOES.every((c) => Array.isArray(db[c])) && db.usuarios.length) return db
  } catch { /* tratado abaixo */ }
  localStorage.setItem(`${CHAVE}:recuperacao:${Date.now()}`, bruto)
  return gravar(semente())
}

const usuarioDe = (db) => db.usuarios.find((u) => u.id === sessionStorage.getItem(CHAVE_USUARIO) && u.ativo)

// Toda função pública lê o estado, confere quem está usando e só então age.
const acao = (fn) => async (...args) => {
  const db = ler()
  const u = usuarioDe(db)
  exige(u, 'Entre para continuar.')
  return fn(db, u, ...args)
}

const agora = () => new Date().toISOString()
const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const contem = (texto, busca = '') => semAcento(texto).includes(semAcento(busca.trim()))
const porNome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')
const achar = (lista, id, nome) => { const x = lista.find((i) => i.id === id); exige(x, `${nome} não encontrado(a) ou removido(a).`); return x }
const vinculoAtivo = (db, alunoId) => db.vinculos.find((v) => v.alunoId === alunoId && !v.fim)
const exigePapel = (u, papel) => exige(u.papel === papel)
const exigeSobre = (db, u, oQue, alunoId) => exige(r.pode(db.vinculos, u, oQue, alunoId))
const feitas = (db, alunoId) => db.sessoes.filter((s) => s.alunoId === alunoId && s.fim).sort((a, b) => b.inicio.localeCompare(a.inicio))
const alunosDe = (db, u) => db.usuarios.filter((a) => a.papel === 'aluno' && r.pode(db.vinculos, u, 'verTreinos', a.id))

// ---- entrada
export async function usuariosDemo() {
  return ler().usuarios.filter((u) => u.ativo).map(({ id, nome, papel }) => ({ id, nome, papel }))
}
export async function entrar(id) {
  const u = achar(ler().usuarios, id, 'Usuário')
  exige(u.ativo, 'Este cadastro está inativo.')
  sessionStorage.setItem(CHAVE_USUARIO, id)
  return u
}
export async function sair() { sessionStorage.removeItem(CHAVE_USUARIO) }
export async function usuarioAtual() { return usuarioDe(ler()) ?? null }

// ---- pessoas
function validarPessoa(db, { id, nome, email }) {
  const limpo = { nome: nome.trim(), email: email.trim().toLowerCase() }
  exige(limpo.nome && limpo.nome.length <= 80, 'Informe um nome de até 80 letras.')
  exige(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo.email), 'Informe um e-mail válido.')
  exige(!db.usuarios.some((u) => u.email === limpo.email && u.id !== id), 'Já existe um cadastro com este e-mail.')
  return limpo
}
function novaPessoa(db, dados, papel) {
  const pessoa = { id: r.novoId(), ...validarPessoa(db, dados), papel, ativo: true, criadoEm: agora() }
  db.usuarios.push(pessoa)
  return pessoa
}
function vincular(db, alunoId, personalId) {
  const atual = vinculoAtivo(db, alunoId)
  if ((atual?.personalId ?? null) === personalId) return
  if (atual) atual.fim = agora()
  if (!personalId) return
  const p = db.usuarios.find((u) => u.id === personalId)
  exige(p?.papel === 'personal' && p.ativo, 'Escolha um personal ativo.')
  db.vinculos.push({ id: r.novoId(), personalId, alunoId, inicio: agora(), fim: null })
}

const resumoAluno = (db, a) => {
  const hoje = r.diaLocal()
  const sessoes = feitas(db, a.id)
  const ultimo = sessoes[0]?.dia ?? null
  return {
    id: a.id, nome: a.nome, email: a.email, ativo: a.ativo, ultimoTreino: ultimo,
    temRotina: db.rotinas.some((x) => x.alunoId === a.id && publicada(db, x)),
    diasParado: r.diasEntre(ultimo ?? r.diaLocal(new Date(a.criadoEm)), hoje),
    treinosNaSemana: r.frequencia(sessoes, r.inicioDaSemana(hoje), hoje),
  }
}

export const listarAlunos = acao((db, u, { busca, arquivados = false } = {}) => {
  exigePapel(u, 'personal')
  return alunosDe(db, u).filter((a) => a.ativo !== arquivados && contem(`${a.nome} ${a.email}`, busca)).map((a) => resumoAluno(db, a)).sort(porNome)
})
export const obterAluno = acao((db, u, id) => {
  exigePapel(u, 'personal')
  exigeSobre(db, u, 'verTreinos', id)
  return resumoAluno(db, achar(db.usuarios, id, 'Aluno'))
})
export const salvarAluno = acao((db, u, dados) => {
  exigePapel(u, 'personal')
  if (!dados.id) {
    const novo = novaPessoa(db, dados, 'aluno')
    vincular(db, novo.id, u.id)
    gravar(db)
    return novo
  }
  exigeSobre(db, u, 'editarAluno', dados.id)
  const aluno = Object.assign(achar(db.usuarios, dados.id, 'Aluno'), validarPessoa(db, dados))
  gravar(db)
  return aluno
})
export const definirAtivo = acao((db, u, id, ativo) => {
  const pessoa = achar(db.usuarios, id, 'Cadastro')
  exige(pessoa.papel !== 'admin')
  if (pessoa.papel === 'aluno') exigeSobre(db, u, 'editarAluno', id)
  else exigeSobre(db, u, 'administrar')
  pessoa.ativo = ativo
  if (!ativo && pessoa.papel === 'personal') for (const v of db.vinculos) if (v.personalId === id && !v.fim) v.fim = agora()
  gravar(db)
})

export const resumoPersonal = acao((db, u) => {
  exigePapel(u, 'personal')
  const alunos = alunosDe(db, u).filter((a) => a.ativo).map((a) => resumoAluno(db, a))
  return {
    alunosAtivos: alunos.length,
    treinosNaSemana: alunos.reduce((t, a) => t + a.treinosNaSemana, 0),
    semResposta: feedbacksDe(db, u).filter(pendente).length,
    atencao: alunos.filter((a) => !a.temRotina || a.diasParado >= 5).sort((a, b) => b.diasParado - a.diasParado),
  }
})

// ---- rotinas
const ultimaVersao = (db, rotinaId) => db.versoes.filter((v) => v.rotinaId === rotinaId).at(-1) ?? null
const publicada = (db, rotina) => !rotina.arquivada && !!ultimaVersao(db, rotina.id)
const exigeRotina = (db, u, rotina) => (rotina.alunoId
  ? exigeSobre(db, u, 'prescrever', rotina.alunoId)
  : exige(u.papel === 'personal' && rotina.personalId === u.id))
const comVersao = (db, rotina) => {
  const v = ultimaVersao(db, rotina.id)
  return { ...rotina, versao: v && { numero: v.numero, publicadaEm: v.publicadaEm } }
}

export const listarModelos = acao((db, u) => {
  exigePapel(u, 'personal')
  return db.rotinas.filter((x) => !x.alunoId && x.personalId === u.id).sort(porNome)
})
export const listarRotinas = acao((db, u, alunoId) => {
  exigeSobre(db, u, 'prescrever', alunoId)
  return db.rotinas.filter((x) => x.alunoId === alunoId).map((x) => comVersao(db, x)).reverse()
})
export const obterRotina = acao((db, u, id) => {
  const rotina = achar(db.rotinas, id, 'Rotina')
  exigeRotina(db, u, rotina)
  return comVersao(db, rotina)
})
function criarRotina(db, u, { alunoId = null, nome, treinos }) {
  const rotina = { id: r.novoId(), personalId: u.id, alunoId, nome, treinos, alterada: !!alunoId, arquivada: false }
  exigeRotina(db, u, rotina)
  db.rotinas.push(rotina)
  gravar(db)
  return comVersao(db, rotina)
}
export const salvarRascunho = acao((db, u, dados) => {
  if (!dados.id) return criarRotina(db, u, dados)
  const rotina = achar(db.rotinas, dados.id, 'Rotina')
  exigeRotina(db, u, rotina)
  Object.assign(rotina, { nome: dados.nome, treinos: dados.treinos, alterada: !!rotina.alunoId })
  gravar(db)
  return comVersao(db, rotina)
})
export const copiarRotina = acao((db, u, id, alunoId = null) => {
  const origem = achar(db.rotinas, id, 'Rotina')
  exigeRotina(db, u, origem)
  const nome = alunoId === origem.alunoId ? `${origem.nome} (cópia)` : origem.nome.replace(/^Modelo: /, '')
  return criarRotina(db, u, { alunoId, nome, treinos: origem.treinos })
})
export const excluirModelo = acao((db, u, id) => {
  const rotina = achar(db.rotinas, id, 'Rotina')
  exigeRotina(db, u, rotina)
  exige(!rotina.alunoId, 'Só um modelo pode ser excluído.')
  db.rotinas = db.rotinas.filter((x) => x.id !== id)
  gravar(db)
})
export const publicarRotina = acao((db, u, id) => {
  const rotina = achar(db.rotinas, id, 'Rotina')
  exigeRotina(db, u, rotina)
  exige(rotina.alunoId, 'Um modelo não é publicado. Copie-o para um aluno.')
  const erros = r.validarRotina(rotina)
  exige(!erros.length, erros.join(' '))
  const instrucoes = new Map(db.exercicios.map((e) => [e.id, e.instrucoes]))
  db.versoes.push({
    id: r.novoId(), rotinaId: id, numero: (ultimaVersao(db, id)?.numero ?? 0) + 1, publicadaEm: agora(), nome: rotina.nome,
    // Cópia com nome e instruções do dia: o histórico não muda com o catálogo.
    treinos: rotina.treinos.map((t) => ({ ...t, itens: t.itens.map((i) => ({ ...i, instrucoes: instrucoes.get(i.exercicioId) ?? '' })) })),
  })
  for (const outra of db.rotinas) if (outra.alunoId === rotina.alunoId && ultimaVersao(db, outra.id)) outra.arquivada = outra.id !== id
  rotina.alterada = false
  gravar(db)
  return comVersao(db, rotina)
})

// ---- exercícios
const dono = (u) => (u.papel === 'admin' ? null : u.id)

export const listarExercicios = acao((db, u, { busca, grupo, equipamento, favoritos } = {}) => {
  exige(u.papel !== 'aluno')
  const meus = new Set(db.favoritos.filter((f) => f.personalId === u.id).map((f) => f.exercicioId))
  return db.exercicios
    .filter((e) => e.ativo && (!e.criadoPor || e.criadoPor === u.id))
    .filter((e) => contem(e.nome, busca) && (!grupo || e.grupo === grupo) && (!equipamento || e.equipamento === equipamento) && (!favoritos || meus.has(e.id)))
    .map((e) => ({ ...e, favorito: meus.has(e.id), editavel: e.criadoPor === dono(u) }))
    .sort(porNome)
})
export const salvarExercicio = acao((db, u, { id, nome, grupo, equipamento, instrucoes = '' }) => {
  exige(u.papel !== 'aluno')
  const dados = { nome: nome.trim(), grupo, equipamento, instrucoes: instrucoes.trim() }
  const existente = id && achar(db.exercicios, id, 'Exercício')
  exige(!existente || existente.criadoPor === dono(u))
  exige(dados.nome && dados.nome.length <= 80, 'Informe um nome de até 80 letras.')
  exige(r.GRUPOS.includes(grupo) && r.EQUIPAMENTOS.includes(equipamento), 'Escolha o grupo muscular e o equipamento.')
  const exercicio = existente ? Object.assign(existente, dados) : { id: r.novoId(), ...dados, criadoPor: dono(u), ativo: true }
  if (!existente) db.exercicios.push(exercicio)
  gravar(db)
  return exercicio
})
export const arquivarExercicio = acao((db, u, id) => {
  const e = achar(db.exercicios, id, 'Exercício')
  exige(u.papel !== 'aluno' && e.criadoPor === dono(u))
  e.ativo = false
  gravar(db)
})
export const favoritar = acao((db, u, exercicioId, sim) => {
  exigePapel(u, 'personal')
  db.favoritos = db.favoritos.filter((f) => !(f.personalId === u.id && f.exercicioId === exercicioId))
  if (sim) db.favoritos.push({ personalId: u.id, exercicioId })
  gravar(db)
})

// ---- treino do aluno
const treinoDa = (db, sessao) => achar(achar(db.versoes, sessao.versaoId, 'Versão').treinos, sessao.treinoId, 'Treino')
const rotinaAtual = (db, alunoId) => db.rotinas.find((x) => x.alunoId === alunoId && publicada(db, x))
const aberta = (db, alunoId) => db.sessoes.find((s) => s.alunoId === alunoId && !s.fim) ?? null

function proximoDo(db, alunoId) {
  const rotina = rotinaAtual(db, alunoId)
  if (!rotina) return { versao: null, proximo: null }
  const versao = ultimaVersao(db, rotina.id)
  const daRotina = new Set(db.versoes.filter((v) => v.rotinaId === rotina.id).map((v) => v.id))
  const ultimo = feitas(db, alunoId).find((s) => daRotina.has(s.versaoId))
  return { versao, proximo: r.proximoTreino(versao.treinos, ultimo?.treinoId) }
}

export const inicioAluno = acao((db, u) => {
  exigePapel(u, 'aluno')
  const sessoes = feitas(db, u.id)
  return { ...proximoDo(db, u.id), emAndamento: aberta(db, u.id), dias: sessoes.map((s) => s.dia), ultimaResposta: sessoes.find((s) => s.resposta) ?? null }
})
export const iniciarSessao = acao((db, u, treinoId) => {
  exigePapel(u, 'aluno')
  const atual = aberta(db, u.id)
  if (atual) return atual
  const { versao, proximo } = proximoDo(db, u.id)
  exige(versao, 'Seu personal ainda não publicou um treino.')
  const treino = treinoId ? achar(versao.treinos, treinoId, 'Treino') : proximo
  const anteriores = feitas(db, u.id).flatMap((s) => s.series).filter((s) => s.feita && s.carga !== null)
  const sessao = {
    id: r.novoId(), alunoId: u.id, versaoId: versao.id, treinoId: treino.id, nomeTreino: treino.nome,
    dia: r.diaLocal(), inicio: agora(), fim: null, esforco: null, comentario: '', resposta: '', respondidaEm: null,
    series: treino.itens.flatMap((i) => i.series.map((s, n) => ({
      itemId: i.id, exercicioId: i.exercicioId, nome: i.nomeExercicio, numero: n + 1, tipo: s.tipo,
      carga: anteriores.find((a) => a.exercicioId === i.exercicioId && a.numero === n + 1 && a.tipo === s.tipo)?.carga ?? s.carga,
      repeticoes: null, feita: false,
    }))),
  }
  db.sessoes.push(sessao)
  gravar(db)
  return sessao
})
export const obterSessao = acao((db, u, id) => {
  const s = achar(db.sessoes, id, 'Treino')
  exigeSobre(db, u, 'verTreinos', s.alunoId)
  return { ...s, treino: treinoDa(db, s) }
})
const minhaAberta = (db, u, id) => {
  const s = achar(db.sessoes, id, 'Treino')
  exigeSobre(db, u, 'registrar', s.alunoId)
  exige(!s.fim, 'Este treino já foi finalizado.')
  return s
}
export const registrarSerie = acao((db, u, id, itemId, numero, { carga, repeticoes, feita }) => {
  const serie = minhaAberta(db, u, id).series.find((s) => s.itemId === itemId && s.numero === numero)
  exige(serie, 'Série não encontrada.')
  exige(carga === null || (carga >= 0 && carga <= 1000), 'Informe a carga em kg, de 0 a 1000.')
  exige(repeticoes === null ? !feita : Number.isInteger(repeticoes) && repeticoes > 0 && repeticoes <= 1000, 'Informe as repetições em número inteiro.')
  Object.assign(serie, { carga, repeticoes, feita })
  gravar(db)
})
export const finalizarSessao = acao((db, u, id, { esforco, comentario = '' }) => {
  const s = achar(db.sessoes, id, 'Treino')
  exigeSobre(db, u, 'registrar', s.alunoId)
  if (s.fim) return s
  exige(Number.isInteger(esforco) && esforco >= 1 && esforco <= 5, 'Escolha o esforço de 1 a 5.')
  Object.assign(s, { fim: agora(), esforco, comentario: comentario.trim().slice(0, 1000) })
  gravar(db)
  return s
})
export const descartarSessao = acao((db, u, id) => {
  minhaAberta(db, u, id)
  db.sessoes = db.sessoes.filter((s) => s.id !== id)
  gravar(db)
})

// ---- acompanhamento
const pendente = (s) => !!s.comentario && !s.resposta
const feedbacksDe = (db, u) => {
  const nomes = new Map(alunosDe(db, u).filter((a) => a.ativo).map((a) => [a.id, a.nome]))
  return db.sessoes.filter((s) => s.fim && nomes.has(s.alunoId)).sort((a, b) => b.fim.localeCompare(a.fim)).map((s) => ({ ...s, nomeAluno: nomes.get(s.alunoId) }))
}

export const historico = acao((db, u, alunoId) => { exigeSobre(db, u, 'verTreinos', alunoId); return feitas(db, alunoId) })
export const evolucao = acao((db, u, alunoId) => { exigeSobre(db, u, 'verTreinos', alunoId); return r.evolucaoCarga(feitas(db, alunoId)) })
export const listarFeedbacks = acao((db, u, { pendentes = false } = {}) => {
  exigePapel(u, 'personal')
  return feedbacksDe(db, u).filter((s) => !pendentes || pendente(s))
})
export const responderFeedback = acao((db, u, id, texto) => {
  const s = achar(db.sessoes, id, 'Treino')
  exigeSobre(db, u, 'prescrever', s.alunoId)
  exige(s.fim, 'O treino ainda não foi finalizado.')
  exige(texto.trim(), 'Escreva a resposta.')
  Object.assign(s, { resposta: texto.trim().slice(0, 1000), respondidaEm: agora() })
  gravar(db)
})
export const relatorioFrequencia = acao((db, u, de, ate) => {
  exigePapel(u, 'personal')
  exige(de && ate && de <= ate, 'A data inicial precisa ser anterior à final.')
  return alunosDe(db, u).filter((a) => a.ativo).map((a) => ({ id: a.id, nome: a.nome, treinos: r.frequencia(feitas(db, a.id), de, ate) }))
    .sort((a, b) => b.treinos - a.treinos || porNome(a, b))
})

// ---- administração: cadastro e vínculos, nunca treinos
const semPersonal = (db, a) => a.papel === 'aluno' && a.ativo && !vinculoAtivo(db, a.id)

export const resumoAdmin = acao((db, u) => {
  exigeSobre(db, u, 'administrar')
  const ativos = (papel) => db.usuarios.filter((x) => x.papel === papel && x.ativo).length
  return { personais: ativos('personal'), alunos: ativos('aluno'), semPersonal: db.usuarios.filter((a) => semPersonal(db, a)).length }
})
export const listarPessoas = acao((db, u, { papel, busca, semVinculo } = {}) => {
  exigeSobre(db, u, 'administrar')
  return db.usuarios
    .filter((x) => x.papel !== 'admin' && (!papel || x.papel === papel) && contem(`${x.nome} ${x.email}`, busca) && (!semVinculo || semPersonal(db, x)))
    .map((x) => ({ ...x, personalId: vinculoAtivo(db, x.id)?.personalId ?? null }))
    .sort(porNome)
})
export const salvarPessoa = acao((db, u, dados) => {
  exigeSobre(db, u, 'administrar')
  let pessoa
  if (dados.id) {
    pessoa = achar(db.usuarios, dados.id, 'Cadastro')
    exige(pessoa.papel !== 'admin')
    Object.assign(pessoa, validarPessoa(db, dados))
  } else {
    exige(['personal', 'aluno'].includes(dados.papel), 'Escolha o perfil.')
    pessoa = novaPessoa(db, dados, dados.papel)
    if (dados.papel === 'aluno') vincular(db, pessoa.id, dados.personalId || null)
  }
  gravar(db)
  return pessoa
})
export const trocarVinculo = acao((db, u, alunoId, personalId) => {
  exigeSobre(db, u, 'administrar')
  exige(achar(db.usuarios, alunoId, 'Aluno').papel === 'aluno', 'Escolha um aluno.')
  vincular(db, alunoId, personalId || null)
  gravar(db)
})
