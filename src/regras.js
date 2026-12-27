// Regras puras: sem tela e sem armazenamento.

export const GRUPOS = ['Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Quadríceps', 'Posterior', 'Glúteos', 'Panturrilha', 'Abdômen', 'Corpo inteiro']
export const EQUIPAMENTOS = ['Barra', 'Halteres', 'Máquina', 'Polia', 'Peso do corpo', 'Elástico', 'Kettlebell']
export const ESFORCOS = ['Leve', 'Moderado', 'Firme', 'Intenso', 'Máximo']

export const novoId = () => crypto.randomUUID()

// ---- permissões (seção 4 do desenho; na fase 2 viram regras do banco)
export function pode(vinculos, usuario, acao, alunoId) {
  if (!usuario?.ativo) return false
  const vinculado = usuario.papel === 'personal' &&
    vinculos.some((v) => v.personalId === usuario.id && v.alunoId === alunoId && !v.fim)
  const proprio = usuario.papel === 'aluno' && usuario.id === alunoId
  switch (acao) {
    case 'administrar': return usuario.papel === 'admin'
    case 'registrar': return proprio
    case 'prescrever': return vinculado
    case 'verTreinos': return vinculado || proprio
    case 'editarAluno': return vinculado || usuario.papel === 'admin'
    default: return false
  }
}

// ---- treino
export function proximoTreino(treinos, ultimoTreinoId) {
  // Sem histórico ou com treino removido, findIndex dá -1 e o próximo é o primeiro.
  return treinos[(treinos.findIndex((t) => t.id === ultimoTreinoId) + 1) % treinos.length] ?? null
}

export function etapas(itens) {
  const grupos = []
  for (const item of itens) {
    const anterior = grupos.at(-1)
    if (item.bloco && anterior?.[0].bloco === item.bloco) anterior.push(item)
    else grupos.push([item])
  }
  return grupos
}

export function normalizarBlocos(itens) {
  return etapas(itens).flatMap((grupo) => {
    const bloco = grupo.length > 1 ? novoId() : null
    return grupo.map((item) => ({ ...item, bloco }))
  })
}

// Segundos de descanso depois de concluir uma série; 0 se a rodada ainda está aberta.
export function descansoApos(etapa, series, itemId, numero) {
  const daRodada = etapa.filter((i) => i.series.length >= numero)
  if (!daRodada.some((i) => i.id === itemId)) return 0
  const fechada = daRodada.every((i) => series.some((s) => s.itemId === i.id && s.numero === numero && s.feita))
  return fechada ? Math.max(...daRodada.map((i) => i.series[numero - 1].descansoSeg || 0)) : 0
}

// '' vira null (não informado); texto inválido vira NaN.
export function lerNumero(texto) {
  const t = String(texto ?? '').trim()
  if (!t) return null
  if (!/^\d+([.,]\d+)?$/.test(t)) return NaN
  const n = Number(t.replace(',', '.'))
  return n <= 1000 ? n : NaN
}

export const repeticoesPadrao = (alvo) => (/^\d+$/.test(String(alvo).trim()) ? Number(alvo) : null)

export function validarRotina({ nome, treinos }) {
  const erros = []
  if (!nome.trim()) erros.push('Dê um nome à rotina.')
  if (!treinos.length) erros.push('Adicione pelo menos um treino.')
  for (const t of treinos) {
    const titulo = t.nome.trim() || 'Treino sem nome'
    if (!t.nome.trim()) erros.push('Há um treino sem nome.')
    if (!t.itens.length) erros.push(`${titulo}: adicione pelo menos um exercício.`)
    for (const i of t.itens) {
      if (!i.series.length) erros.push(`${titulo}, ${i.nomeExercicio}: adicione pelo menos uma série.`)
      else if (i.series.some((s) => !String(s.repeticoes).trim())) erros.push(`${titulo}, ${i.nomeExercicio}: informe as repetições de todas as séries.`)
    }
  }
  return erros
}

// ---- datas: um dia é sempre 'AAAA-MM-DD' no fuso do aparelho
const dois = (n) => String(n).padStart(2, '0')
const utc = (dia) => Date.parse(dia + 'T00:00:00Z')
const UM_DIA = 86400000

export const diaLocal = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`
export const somarDias = (dia, n) => new Date(utc(dia) + n * UM_DIA).toISOString().slice(0, 10)
export const diasEntre = (de, ate) => (utc(ate) - utc(de)) / UM_DIA
export const inicioDaSemana = (dia) => somarDias(dia, -((new Date(utc(dia)).getUTCDay() + 6) % 7))

// ---- acompanhamento
export const frequencia = (sessoes, de, ate) => sessoes.filter((s) => s.fim && s.dia >= de && s.dia <= ate).length

export function evolucaoCarga(sessoes) {
  const porExercicio = new Map()
  const feitas = sessoes.filter((s) => s.fim).sort((a, b) => a.inicio.localeCompare(b.inicio))
  for (const sessao of feitas) {
    const maiores = new Map()
    for (const s of sessao.series) {
      if (!s.feita || s.tipo === 'aquecimento' || s.carga === null) continue
      if (s.carga > (maiores.get(s.exercicioId)?.carga ?? -1)) maiores.set(s.exercicioId, s)
    }
    for (const [exercicioId, s] of maiores) {
      const e = porExercicio.get(exercicioId) ?? { exercicioId, pontos: [] }
      e.nome = s.nome
      e.pontos.push({ dia: sessao.dia, carga: s.carga, repeticoes: s.repeticoes })
      porExercicio.set(exercicioId, e)
    }
  }
  return [...porExercicio.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
