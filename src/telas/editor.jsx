import { useEffect, useRef, useState } from 'react'
import * as d from '../dados.js'
import { normalizarBlocos, novoId } from '../regras.js'
import { Campo, CampoNumero, Carregar, Confirmar, Dialogo, Icone, Tag, Tela, useDados, useExecutar, Vazio } from '../ui.jsx'
import { ListaExercicios } from './exercicios.jsx'
import { SituacaoRotina } from './personal.jsx'

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function Editor({ id }) {
  const estado = useDados(() => d.obterRotina(id), [id])
  if (!estado.dados) return <Tela titulo="Rotina" voltar="#/treinos"><Carregar de={estado}>{() => null}</Carregar></Tela>
  return <Formulario key={estado.dados.revisao} inicial={estado.dados} recarregar={estado.recarregar} />
}

function Formulario({ inicial, recarregar }) {
  const executar = useExecutar()
  const [rotina, setRotina] = useState(inicial)
  const [remover, setRemover] = useState(null)
  const modelo = !rotina.alunoId

  // Toda mudança é feita numa cópia e salva como rascunho; o aluno só recebe ao publicar.
  const mudar = (alterar) => {
    const nova = structuredClone(rotina)
    alterar(nova)
    for (const t of nova.treinos) t.itens = normalizarBlocos(t.itens)
    nova.alterada = !modelo
    setRotina(nova)
    executar(() => {}) // tira da frente o aviso que esta mudança pode estar corrigindo
    salvar(nova)
  }

  // Um salvamento por vez, sempre com o texto mais novo: rede lenta não embaralha a ordem.
  const [situacao, setSituacao] = useState('salvo') // salvo | salvando | falhou | conflito
  const gravacao = useRef({ revisao: inicial.revisao, proxima: null, emCurso: null })
  const gravar = async () => {
    const g = gravacao.current
    setSituacao('salvando')
    while (g.proxima) {
      const nova = g.proxima
      g.proxima = null
      try { g.revisao = (await d.salvarRascunho({ ...nova, revisao: g.revisao })).revisao } catch (erro) {
        g.proxima ??= nova // continua por salvar
        g.parou = true
        setSituacao(erro instanceof d.ErroConflito ? 'conflito' : 'falhou')
        if (!(erro instanceof d.ErroConflito)) await executar(() => { throw erro })
        return
      }
    }
    g.parou = false
    setSituacao('salvo')
  }
  const salvar = (nova) => {
    const g = gravacao.current
    if (nova) g.proxima = nova
    g.emCurso ??= gravar().finally(() => { g.emCurso = null; if (g.proxima && !g.parou) salvar() })
    return g.emCurso
  }
  useEffect(() => {
    const avisar = (e) => { if (gravacao.current.proxima || gravacao.current.emCurso) e.preventDefault() }
    addEventListener('beforeunload', avisar)
    return () => removeEventListener('beforeunload', avisar)
  }, [])

  const publicar = async () => {
    const g = gravacao.current
    if (g.proxima || g.emCurso) await salvar()
    if (g.proxima) return // o aviso de falha já está na tela
    const ok = await executar(() => d.publicarRotina({ ...rotina, revisao: g.revisao }).catch((erro) => {
      if (erro instanceof d.ErroConflito) setSituacao('conflito')
      throw erro
    }), 'Rotina publicada. O aluno já pode treinar.')
    if (ok) { g.revisao = ok[0].revisao; setRotina(ok[0]) }
  }

  return (
    <Tela titulo={modelo ? 'Editar modelo' : 'Editar rotina'} voltar={modelo ? '#/treinos' : `#/alunos/${rotina.alunoId}`} acoes={<SituacaoRotina rotina={rotina} />}>
      <Campo rotulo={modelo ? 'Nome do modelo' : 'Nome da rotina'} value={rotina.nome} maxLength={80} onChange={(e) => mudar((r) => { r.nome = e.target.value })} />
      <p className="m">{modelo ? 'As mudanças são salvas sozinhas.' : 'As mudanças são salvas sozinhas como rascunho. O aluno só vê depois de publicar.'}</p>
      {situacao === 'conflito' && <div className="cartao pilha" role="alert"><Tag tipo="warning">Esta rotina mudou em outra aba ou aparelho</Tag><p>Para não apagar o que foi feito lá, suas últimas mudanças aqui não foram salvas.</p><button className="btn pri inicio" onClick={recarregar}>Ver a versão mais nova</button></div>}
      {situacao === 'falhou' && <div className="cartao pilha" role="alert"><Tag tipo="warning">Mudanças ainda não salvas</Tag><p>Elas continuam nesta tela. Tente de novo antes de sair.</p><button className="btn pri inicio" onClick={() => salvar()}>Salvar agora</button></div>}
      {rotina.treinos.map((t, ti) => <TreinoEditavel key={t.id} treino={t} mudar={(f) => mudar((r) => f(r.treinos[ti]))} aoRemover={() => setRemover(t)} />)}
      <button className="btn sec" onClick={() => mudar((r) => r.treinos.push({ id: novoId(), nome: `Treino ${LETRAS[r.treinos.length] ?? r.treinos.length + 1}`, itens: [] }))}><Icone nome="mais" />Adicionar treino</button>
      {!modelo && <div className="pe"><button className="btn pri" onClick={publicar} disabled={!rotina.alterada && !rotina.arquivada}>{rotina.versao ? 'Publicar nova versão' : 'Publicar para o aluno'}</button></div>}
      {remover && <Confirmar titulo="Remover treino" acao="Remover" perigo fechar={() => setRemover(null)} texto={`"${remover.nome}" e seus exercícios saem desta rotina.`} confirmar={() => mudar((r) => { r.treinos = r.treinos.filter((x) => x.id !== remover.id) })} />}
    </Tela>
  )
}

function TreinoEditavel({ treino, mudar, aoRemover }) {
  const [escolhendo, setEscolhendo] = useState(false)
  const adicionar = (e) => {
    setEscolhendo(false)
    mudar((t) => t.itens.push({ id: novoId(), exercicioId: e.id, nomeExercicio: e.nome, bloco: null, observacao: '', series: Array.from({ length: 3 }, () => ({ tipo: 'normal', repeticoes: '10', carga: null, descansoSeg: 60 })) }))
  }
  return (
    <section className="cartao pilha" aria-label={treino.nome}>
      <div className="linha entre"><Campo rotulo="Nome do treino" value={treino.nome} maxLength={40} onChange={(e) => mudar((t) => { t.nome = e.target.value })} />
        <button className="btn dis" onClick={aoRemover}>Remover<span className="so-leitor"> {treino.nome}</span></button></div>
      {treino.itens.length ? <ol className="pilha limpa">{treino.itens.map((item, i) => <ItemEditavel key={item.id} item={item} i={i} itens={treino.itens} mudar={mudar} />)}</ol> : <Vazio>Nenhum exercício neste treino.</Vazio>}
      <button className="btn sec" onClick={() => setEscolhendo(true)}><Icone nome="mais" />Adicionar exercício</button>
      {escolhendo && <Dialogo titulo={`Adicionar a ${treino.nome}`} fechar={() => setEscolhendo(false)}><ListaExercicios aoEscolher={adicionar} /></Dialogo>}
    </section>
  )
}

function ItemEditavel({ item, i, itens, mudar }) {
  const nome = item.nomeExercicio
  const proximo = itens[i + 1]
  const juntos = item.bloco && proximo?.bloco === item.bloco
  const mudarSerie = (n, dados) => mudar((t) => Object.assign(t.itens[i].series[n], dados))
  const mover = (para) => mudar((t) => { t.itens.splice(para, 0, ...t.itens.splice(i, 1)) })
  const combinar = () => mudar((t) => {
    if (juntos) { // separa a partir daqui: o que vem depois vira outro grupo
      const depois = novoId()
      for (let k = i + 1; t.itens[k]?.bloco === item.bloco; k++) t.itens[k].bloco = depois
      return
    }
    const bloco = item.bloco ?? novoId()
    const antigo = t.itens[i + 1].bloco
    t.itens[i].bloco = bloco
    if (antigo) for (const x of t.itens) { if (x.bloco === antigo) x.bloco = bloco } else t.itens[i + 1].bloco = bloco
  })
  return (
    <li className={`cartao pilha ${item.bloco ? 'combinado' : ''}`}>
      <div className="linha entre"><div><h3>{nome}</h3>{item.bloco && <p className="m">Combinado, feito em rodadas</p>}</div>
        <div className="linha junto">
          <button className="btn icone-btn" aria-label={`Subir ${nome}`} disabled={!i} onClick={() => mover(i - 1)}><Icone nome="sobe" /></button>
          <button className="btn icone-btn" aria-label={`Descer ${nome}`} disabled={!proximo} onClick={() => mover(i + 1)}><Icone nome="desce" /></button>
          <button className="btn icone-btn" aria-label={`Remover ${nome}`} onClick={() => mudar((t) => t.itens.splice(i, 1))}><Icone nome="fecha" /></button>
        </div></div>
      <div className="serie edita rotulos" aria-hidden="true"><span>Série</span><span>Repet.</span><span>Carga kg</span><span>Desc. s</span><span /></div>
      {item.series.map((s, n) => {
        const de = `da série ${n + 1} de ${nome}`
        return (
          <div className="serie edita" key={n}>
            <button className="marca-serie" aria-pressed={s.tipo === 'aquecimento'} aria-label={`Aquecimento: série ${n + 1} de ${nome}`} title="Marcar como aquecimento" onClick={() => mudarSerie(n, { tipo: s.tipo === 'aquecimento' ? 'normal' : 'aquecimento' })}>{s.tipo === 'aquecimento' ? 'A' : n + 1}</button>
            <input aria-label={`Repetições ${de}`} value={s.repeticoes} maxLength={12} autoComplete="off" onChange={(e) => mudarSerie(n, { repeticoes: e.target.value })} />
            <CampoNumero rotulo={`Carga ${de}`} valor={s.carga} onValor={(carga) => mudarSerie(n, { carga })} />
            <CampoNumero rotulo={`Descanso ${de}`} inteiro valor={s.descansoSeg} onValor={(v) => mudarSerie(n, { descansoSeg: v ?? 0 })} />
            <button className="btn icone-btn" aria-label={`Remover série ${n + 1} de ${nome}`} onClick={() => mudar((t) => t.itens[i].series.splice(n, 1))}><Icone nome="fecha" /></button>
          </div>
        )
      })}
      <div className="linha">
        <button className="btn dis" onClick={() => mudar((t) => t.itens[i].series.push({ tipo: 'normal', repeticoes: '10', carga: null, descansoSeg: 60, ...item.series.at(-1) }))}>Repetir última série</button>
        {proximo && <button className="btn dis" onClick={combinar}>{juntos ? 'Separar do próximo' : 'Combinar com o próximo'}</button>}
      </div>
      <Campo rotulo="Observação para o aluno" value={item.observacao} maxLength={300} onChange={(e) => mudar((t) => { t.itens[i].observacao = e.target.value })} />
    </li>
  )
}
