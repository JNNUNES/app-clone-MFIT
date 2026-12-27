import test from 'node:test'
import assert from 'node:assert/strict'
import * as r from '../src/regras.js'

const serie = (extra = {}) => ({ tipo: 'normal', repeticoes: '10', carga: 20, descansoSeg: 60, ...extra })
const item = (id, bloco = null, n = 2) => ({ id, exercicioId: 'e-' + id, nomeExercicio: id, bloco, series: Array.from({ length: n }, () => serie()) })

test('permissões seguem a tabela do desenho', () => {
  const vinculos = [
    { personalId: 'p1', alunoId: 'a1', fim: null },
    { personalId: 'p2', alunoId: 'a1', fim: '2026-01-01' },
  ]
  const p1 = { id: 'p1', papel: 'personal', ativo: true }
  const p2 = { id: 'p2', papel: 'personal', ativo: true }
  const a1 = { id: 'a1', papel: 'aluno', ativo: true }
  const a2 = { id: 'a2', papel: 'aluno', ativo: true }
  const adm = { id: 'g', papel: 'admin', ativo: true }
  const quem = (acao) => [p1, p2, a1, a2, adm].filter((u) => r.pode(vinculos, u, acao, 'a1')).map((u) => u.id)
  assert.deepEqual(quem('prescrever'), ['p1'])
  assert.deepEqual(quem('verTreinos'), ['p1', 'a1'])
  assert.deepEqual(quem('registrar'), ['a1'])
  assert.deepEqual(quem('editarAluno'), ['p1', 'g'])
  assert.deepEqual(quem('administrar'), ['g'])
  assert.equal(r.pode(vinculos, { ...p1, ativo: false }, 'prescrever', 'a1'), false)
  assert.equal(r.pode(vinculos, null, 'verTreinos', 'a1'), false)
  assert.equal(r.pode(vinculos, adm, 'inexistente', 'a1'), false)
})

test('próximo treino segue a ordem, volta ao início e suporta treino removido', () => {
  const t = [{ id: 'A' }, { id: 'B' }, { id: 'C' }]
  assert.equal(r.proximoTreino(t, null).id, 'A')
  assert.equal(r.proximoTreino(t, 'A').id, 'B')
  assert.equal(r.proximoTreino(t, 'C').id, 'A')
  assert.equal(r.proximoTreino(t, 'removido').id, 'A')
  assert.equal(r.proximoTreino([], 'A'), null)
})

test('etapas juntam só combinados vizinhos', () => {
  const ids = r.etapas([item('a'), item('b', 'x'), item('c', 'x'), item('d')]).map((e) => e.map((i) => i.id).join(''))
  assert.deepEqual(ids, ['a', 'bc', 'd'])
})

test('normalizarBlocos desfaz combinado que ficou sozinho ou separado', () => {
  const blocos = (l) => r.normalizarBlocos(l).map((i) => i.bloco)
  assert.deepEqual(blocos([item('a', 'x'), item('b')]), [null, null])
  assert.deepEqual(blocos([item('a', 'x'), item('b'), item('c', 'x')]), [null, null, null])
  const dois = blocos([item('a', 'x'), item('b', 'x'), item('c'), item('d', 'x'), item('e', 'x')])
  assert.equal(dois[0], dois[1])
  assert.equal(dois[3], dois[4])
  assert.notEqual(dois[0], dois[3])
})

test('descanso: por série no exercício simples e por rodada no combinado', () => {
  const reg = (itemId, numero, feita) => ({ itemId, numero, feita })
  const simples = [item('a')]
  assert.equal(r.descansoApos(simples, [reg('a', 1, true), reg('a', 2, false)], 'a', 1), 60)
  const par = [item('a', 'x'), item('b', 'x')]
  par[1].series[0].descansoSeg = 90
  const aberta = [reg('a', 1, true), reg('b', 1, false)]
  assert.equal(r.descansoApos(par, aberta, 'a', 1), 0)
  const fechada = [reg('a', 1, true), reg('b', 1, true)]
  assert.equal(r.descansoApos(par, fechada, 'b', 1), 90)
  const desigual = [item('a', 'x', 3), item('b', 'x', 1)]
  assert.equal(r.descansoApos(desigual, [reg('a', 3, true)], 'a', 3), 60)
})

test('números aceitam vírgula e recusam texto', () => {
  assert.equal(r.lerNumero('42,5'), 42.5)
  assert.equal(r.lerNumero(' 40 '), 40)
  assert.equal(r.lerNumero(''), null)
  for (const ruim of ['abc', '-5', '1e3', '4,5,6', '1001']) assert.ok(Number.isNaN(r.lerNumero(ruim)), ruim)
  assert.equal(r.repeticoesPadrao('10'), 10)
  assert.equal(r.repeticoesPadrao('8-12'), null)
})

test('datas e frequência respeitam os limites do período', () => {
  assert.equal(r.diaLocal(new Date(2026, 0, 5, 23, 59)), '2026-01-05')
  assert.equal(r.somarDias('2026-02-28', 1), '2026-03-01')
  assert.equal(r.diasEntre('2025-12-30', '2026-01-02'), 3)
  assert.equal(r.inicioDaSemana('2026-12-27'), '2026-12-21')
  assert.equal(r.inicioDaSemana('2026-12-21'), '2026-12-21')
  const s = [
    { dia: '2026-01-01', fim: 'x' }, { dia: '2026-01-05', fim: 'x' },
    { dia: '2026-01-05', fim: null }, { dia: '2026-01-06', fim: 'x' },
  ]
  assert.equal(r.frequencia(s, '2026-01-01', '2026-01-05'), 2)
})

test('evolução usa a maior carga feita e ignora aquecimento e série não feita', () => {
  const s = (carga, extra = {}) => ({ exercicioId: 'e', nome: 'Supino', tipo: 'normal', carga, repeticoes: 8, feita: true, ...extra })
  const [e] = r.evolucaoCarga([
    { inicio: '2', dia: '2026-01-03', fim: 'x', series: [s(35)] },
    { inicio: '1', dia: '2026-01-01', fim: 'x', series: [s(30), s(32), s(80, { feita: false }), s(90, { tipo: 'aquecimento' }), s(null)] },
    { inicio: '3', dia: '2026-01-04', fim: null, series: [s(99)] },
  ])
  assert.equal(e.nome, 'Supino')
  assert.deepEqual(e.pontos, [{ dia: '2026-01-01', carga: 32, repeticoes: 8 }, { dia: '2026-01-03', carga: 35, repeticoes: 8 }])
})

test('rotina só publica completa', () => {
  const ok = { nome: 'Força', treinos: [{ id: 'A', nome: 'A', itens: [item('a')] }] }
  assert.deepEqual(r.validarRotina(ok), [])
  assert.equal(r.validarRotina({ ...ok, nome: ' ' }).length, 1)
  assert.equal(r.validarRotina({ ...ok, treinos: [] }).length, 1)
  assert.equal(r.validarRotina({ ...ok, treinos: [{ id: 'A', nome: 'A', itens: [] }] }).length, 1)
  assert.equal(r.validarRotina({ ...ok, treinos: [{ id: 'A', nome: 'A', itens: [item('a', null, 0)] }] }).length, 1)
  const semReps = item('a'); semReps.series[0].repeticoes = ''
  assert.equal(r.validarRotina({ ...ok, treinos: [{ id: 'A', nome: 'A', itens: [semReps] }] }).length, 1)
})
