// Dados fictícios da demonstração. As datas são relativas ao dia de hoje.
import { EXERCICIOS } from './exercicios.js'
import { diaLocal } from './regras.js'

const nomes = new Map(EXERCICIOS.map((e) => [e.id, e]))

const item = (id, exercicioId, n, repeticoes, carga, descansoSeg, extra = {}) => ({
  id, exercicioId, nomeExercicio: nomes.get(exercicioId).nome, bloco: null, observacao: '',
  series: Array.from({ length: n }, () => ({ tipo: 'normal', repeticoes, carga, descansoSeg })), ...extra,
})

const forca = () => [
  { id: 'fa', nome: 'Treino A', itens: [
    item('fa1', 'agachamento-livre', 3, '8-10', 40, 90, { observacao: 'Desça controlando, sem pressa.' }),
    item('fa2', 'supino-reto-halteres', 3, '10', 14, 60),
    item('fa3', 'remada-baixa', 3, '10', 30, 60),
  ] },
  { id: 'fb', nome: 'Treino B', itens: [
    item('fb1', 'levantamento-romeno', 3, '10', 30, 90),
    item('fb2', 'elevacao-lateral', 3, '12', 6, 45, { bloco: 'par' }),
    item('fb3', 'triceps-corda', 3, '12', 15, 45, { bloco: 'par' }),
  ] },
]

export function semente(agora = new Date()) {
  const quando = (diasAtras, hora = 8) => {
    const d = new Date(agora)
    d.setDate(d.getDate() - diasAtras)
    d.setHours(hora, 0, 0, 0)
    return d
  }
  const iso = (dias, hora) => quando(dias, hora).toISOString()
  const usuario = (id, nome, papel, dias, ativo = true) => ({ id, nome, email: `${id}@exemplo.test`, papel, ativo, criadoEm: iso(dias) })
  const vinculo = (personalId, alunoId, dias) => ({ id: `${personalId}-${alunoId}`, personalId, alunoId, inicio: iso(dias), fim: null })

  const rotinas = [
    { id: 'r-ana', personalId: 'paula', alunoId: 'ana', nome: 'Força inicial', treinos: forca(), alterada: false, arquivada: false },
    { id: 'r-bruno', personalId: 'paula', alunoId: 'bruno', nome: 'Volta aos treinos', treinos: forca(), alterada: false, arquivada: false },
    { id: 'r-elis', personalId: 'otavio', alunoId: 'elis', nome: 'Base geral', treinos: forca(), alterada: false, arquivada: false },
    { id: 'm-base', personalId: 'paula', alunoId: null, nome: 'Modelo: força A/B', treinos: forca(), alterada: false, arquivada: false },
  ]
  const versoes = rotinas.filter((r) => r.alunoId).map((r) => ({
    id: 'v-' + r.id, rotinaId: r.id, numero: 1, publicadaEm: iso(35), nome: r.nome,
    treinos: r.treinos.map((t) => ({ ...t, itens: t.itens.map((i) => ({ ...i, instrucoes: nomes.get(i.exercicioId).instrucoes })) })),
  }))

  const sessao = (alunoId, diasAtras, indice, aumento, esforco, comentario = '', resposta = '') => {
    const versao = versoes.find((v) => v.id === 'v-r-' + alunoId)
    const treino = versao.treinos[indice]
    const inicio = quando(diasAtras)
    return {
      id: `s-${alunoId}-${diasAtras}`, alunoId, versaoId: versao.id, treinoId: treino.id, nomeTreino: treino.nome,
      dia: diaLocal(inicio), inicio: inicio.toISOString(), fim: iso(diasAtras, 9), esforco, comentario, resposta,
      respondidaEm: resposta ? iso(diasAtras, 12) : null,
      series: treino.itens.flatMap((i) => i.series.map((s, n) => ({
        itemId: i.id, exercicioId: i.exercicioId, nome: i.nomeExercicio, numero: n + 1, tipo: s.tipo,
        carga: s.carga + aumento, repeticoes: 10, feita: true,
      }))),
    }
  }

  return {
    usuarios: [
      usuario('paula', 'Paula Personal', 'personal', 90),
      usuario('otavio', 'Otávio Personal', 'personal', 80),
      usuario('ana', 'Ana Aluna', 'aluno', 40),
      usuario('bruno', 'Bruno Aluno', 'aluno', 38),
      usuario('caio', 'Caio Aluno', 'aluno', 1),
      usuario('elis', 'Elis Aluna', 'aluno', 36),
      usuario('duda', 'Duda Aluna', 'aluno', 3),
      usuario('gestao', 'Gestão Exemplo', 'admin', 95),
    ],
    vinculos: [vinculo('paula', 'ana', 40), vinculo('paula', 'bruno', 38), vinculo('paula', 'caio', 1), vinculo('otavio', 'elis', 36)],
    exercicios: EXERCICIOS,
    favoritos: [{ personalId: 'paula', exercicioId: 'agachamento-livre' }],
    rotinas,
    versoes,
    sessoes: [
      sessao('ana', 16, 0, 0, 3, 'Primeiro treino, gostei.', 'Ótimo começo!'),
      sessao('ana', 13, 1, 0, 3),
      sessao('ana', 9, 0, 2.5, 3),
      sessao('ana', 6, 1, 2.5, 4),
      sessao('ana', 2, 0, 5, 4, 'Senti o ombro na última série do supino.'),
      sessao('bruno', 12, 0, 0, 4, 'Bem puxado.', 'Vamos ajustar juntos.'),
      sessao('bruno', 8, 1, 0, 5, 'Fiquei sem tempo no fim.'),
      sessao('elis', 1, 0, 0, 2, 'Tranquilo.'),
    ],
  }
}
