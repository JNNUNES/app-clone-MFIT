import { useEffect, useRef, useState } from 'react'
import * as d from '../dados.js'
import { descansoApos, ESFORCOS, etapas, evolucaoCarga, repeticoesPadrao } from '../regras.js'
import { useFila } from './conta.jsx'
import { Calendario, Campo, CampoNumero, Carregar, Confirmar, EvolucaoCarga, formatarDia, formatarKg, Historico, Icone, plural, Tag, Tela, useDados, useExecutar, Vazio } from '../ui.jsx'

const textoDescanso = (s) => (s ? `descanso de ${s} s` : 'sem descanso')
const alvos = (item) => { const a = [...new Set(item.series.map((s) => s.repeticoes))]; return a.length === 1 ? a[0] : a.join(', ') }

// Aparece só quando algo não chegou ao servidor.
function AvisoEnvio() {
  const { pendentes, semConexao, recusa, sessao } = useFila()
  const [apagar, setApagar] = useState(false)
  if (!semConexao && !recusa) return null
  const guardados = plural(pendentes, 'registro guardado', 'registros guardados')
  const botao = <button className="btn sec" onClick={d.tentarEnviar}>Tentar de novo</button>
  if (!recusa) return (
    <div className="cartao pilha" role="status"><Tag tipo="warning">{sessao.fim ? 'Treino por enviar' : 'Sem conexão'}</Tag>
      <p>{sessao.fim ? `${sessao.nome}, de ${formatarDia(sessao.dia)}, está guardado neste aparelho e será enviado quando a conexão voltar.` : `${guardados} neste aparelho. Pode continuar o treino.`}</p><div className="linha">{botao}</div></div>
  )
  return (
    <div className="cartao pilha" role="alert"><Tag tipo="danger">Treino não enviado</Tag>
      <p>{sessao.nome}, de {formatarDia(sessao.dia)}: {recusa} {guardados} neste aparelho.</p>
      <div className="linha">{botao}<button className="btn dis" onClick={() => setApagar(true)}>Apagar cópia deste aparelho</button></div>
      {apagar && <Confirmar titulo="Apagar cópia" acao="Apagar" perigo fechar={() => setApagar(false)} confirmar={() => { d.apagarCopia(); location.hash = '#/' }} texto="O que não foi enviado deste treino será perdido. Não dá para desfazer." />}
    </div>
  )
}

export function InicioAluno() {
  const executar = useExecutar()
  const { pendentes } = useFila()
  const estado = useDados(d.inicioAluno, [pendentes > 0]) // busca de novo quando a fila esvazia
  const [descartar, setDescartar] = useState(false)
  const comecar = async (id) => { const ok = await executar(() => d.iniciarSessao(id)); if (ok) location.hash = `#/treino/${ok[0].id}` }
  return (
    <Tela titulo="Início">
      <AvisoEnvio />
      <Carregar de={estado}>{({ versao, proximo, emAndamento, dias, ultimaResposta, semConexao }) => <>
        {emAndamento ? (
          <section className="cartao pilha"><div><p className="m">Treino em andamento, de {formatarDia(emAndamento.dia)}</p><h2>{emAndamento.nomeTreino}</h2></div>
            <a className="btn pri" href={`#/treino/${emAndamento.id}`}>Continuar treino</a><button className="btn dis" onClick={() => setDescartar(true)}>Descartar</button></section>
        ) : proximo ? (
          <section className="cartao pilha"><div><p className="m">Próximo treino · {versao.nome}</p><h2>{proximo.nome}</h2></div>
            <p className="m">{proximo.itens.map((i) => i.nomeExercicio).join(', ')}</p><button className="btn pri" onClick={() => comecar(proximo.id)}>Começar treino</button></section>
        ) : semConexao ? <Vazio>Sem conexão. Seus treinos aparecem aqui quando a internet voltar.</Vazio>
          : <Vazio>Seu personal ainda não publicou um treino. Assim que publicar, ele aparece aqui.</Vazio>}
        <div className="colunas">
          {!semConexao && <Calendario dias={dias} />}
          {ultimaResposta && <section className="cartao pilha"><h2>Do seu personal</h2><p className="fala">{ultimaResposta.resposta}</p><p className="m">Sobre {ultimaResposta.nomeTreino}, de {formatarDia(ultimaResposta.dia)}</p></section>}
        </div>
        {!emAndamento && versao?.treinos.length > 1 && <section className="pilha"><h2>Outros treinos da rotina</h2>
          <ul className="colunas limpa">{versao.treinos.filter((t) => t.id !== proximo.id).map((t) => (
            <li key={t.id} className="cartao linha entre"><div><h3>{t.nome}</h3><p className="m">{plural(t.itens.length, 'exercício', 'exercícios')}</p></div><button className="btn sec" onClick={() => comecar(t.id)}>Fazer<span className="so-leitor"> {t.nome}</span></button></li>
          ))}</ul></section>}
        {descartar && <Confirmar titulo="Descartar treino" acao="Descartar" perigo fechar={() => setDescartar(false)} texto="As séries registradas neste treino serão apagadas." confirmar={async () => { if (await executar(() => d.descartarSessao(emAndamento.id), 'Treino descartado.')) estado.recarregar() }} />}
      </>}</Carregar>
    </Tela>
  )
}

export function Treino({ id }) {
  const estado = useDados(() => d.obterSessao(id), [id])
  if (!estado.dados) return <Tela titulo="Treino"><Carregar de={estado}>{() => null}</Carregar></Tela>
  if (estado.dados.fim) return <JaFinalizado />
  return <Execucao sessao={estado.dados} />
}
const JaFinalizado = () => <Tela titulo="Treino finalizado"><Vazio acao={<a className="btn pri" href="#/evolucao">Ver evolução</a>}>Este treino já está no seu histórico.</Vazio></Tela>

function Execucao({ sessao }) {
  const passos = etapas(sessao.treino.itens)
  const [series, setSeries] = useState(sessao.series)
  const completa = (passo) => series.every((s) => s.feita || !passo.some((i) => i.id === s.itemId))
  // Ao retomar, volta ao primeiro exercício com série pendente.
  const [atual, setAtual] = useState(() => Math.max(0, passos.findIndex((p) => !completa(p))))
  const [descanso, setDescanso] = useState(null) // { fim, total }
  const executar = useExecutar()
  const passo = passos[atual]
  const combinado = passo.length > 1
  const rodadas = Math.max(...passo.map((i) => i.series.length))

  // A referência guarda o valor mais novo: duas mudanças seguidas não se desfazem.
  const recentes = useRef(sessao.series)
  const trocar = (antes, depois) => { recentes.current = recentes.current.map((s) => (s === antes ? depois : s)); setSeries(recentes.current) }
  const salvar = async ({ itemId, numero }, mudanca) => {
    const serie = recentes.current.find((s) => s.itemId === itemId && s.numero === numero)
    const nova = { ...serie, ...mudanca }
    trocar(serie, nova)
    if (!await executar(() => d.registrarSerie(sessao.id, itemId, numero, nova))) return trocar(nova, serie)
    const todas = recentes.current
    if (!nova.feita || serie.feita) return
    const segundos = todas.every((s) => s.feita) ? 0 : descansoApos(passo, todas, serie.itemId, serie.numero)
    if (segundos) setDescanso({ fim: Date.now() + segundos * 1000, total: segundos })
  }
  const linha = (item, numero) => {
    const s = series.find((x) => x.itemId === item.id && x.numero === numero)
    return s && <LinhaSerie key={item.id + numero} serie={s} alvo={item.series[numero - 1].repeticoes} nome={item.nomeExercicio} salvar={salvar} />
  }
  const rotulos = <div className="serie rotulos" aria-hidden="true"><span>Série</span><span>Carga (kg)</span><span>Repetições</span><span>Feita</span></div>

  return (
    <div className="estreita centro">
      <Tela titulo={sessao.nomeTreino} sobre={`Etapa ${atual + 1} de ${passos.length}`} acoes={<a className="btn dis" href="#/">Sair</a>}>
        <AvisoEnvio />
        <nav className="passos" aria-label="Etapas do treino">{passos.map((p, i) => (
          <button key={p[0].id} className="btn sec" aria-current={i === atual ? 'step' : undefined} aria-label={`Etapa ${i + 1}: ${p.map((x) => x.nomeExercicio).join(' e ')}${completa(p) ? ', concluída' : ''}`} onClick={() => setAtual(i)}>{completa(p) ? <Icone nome="certo" /> : i + 1}</button>
        ))}</nav>
        <section className="pilha" key={atual} aria-label={`Etapa ${atual + 1}`}>
          {combinado && <p className="m">Exercícios combinados: faça um de cada por rodada e descanse no fim.</p>}
          {passo.map((item) => (
            <div key={item.id} className={`pilha ${combinado ? 'cartao combinado' : ''}`}>
              <div><h2>{item.nomeExercicio}</h2><p className="m">{plural(item.series.length, 'série', 'séries')} de {alvos(item)} · {textoDescanso(item.series[0].descansoSeg)}</p></div>
              {item.observacao && <p className="fala"><span className="m">Do seu personal</span>{item.observacao}</p>}
              {item.instrucoes && <details><summary>Como fazer</summary><p className="m">{item.instrucoes}</p></details>}
              {!combinado && <>{rotulos}{item.series.map((_, n) => linha(item, n + 1))}</>}
            </div>
          ))}
          {combinado && Array.from({ length: rodadas }, (_, n) => (
            <fieldset key={n} className="pilha"><legend>Rodada {n + 1}</legend>{rotulos}
              {passo.filter((i) => i.series[n]).map((item) => <div key={item.id}><p className="m">{item.nomeExercicio}</p>{linha(item, n + 1)}</div>)}
            </fieldset>
          ))}
        </section>
        {descanso && <Descanso key={descanso.fim} {...descanso} somar={() => setDescanso({ fim: Math.max(descanso.fim, Date.now()) + 15000, total: descanso.total + 15 })} encerrar={() => setDescanso(null)} />}
        <div className="pe">
          <button className="btn sec" disabled={!atual} onClick={() => setAtual(atual - 1)}>Anterior</button>
          {atual < passos.length - 1 ? <button className="btn pri" onClick={() => setAtual(atual + 1)}>Próximo</button> : <a className="btn pri" href={`#/treino/${sessao.id}/fim`}>Finalizar</a>}
        </div>
      </Tela>
    </div>
  )
}

function LinhaSerie({ serie, alvo, nome, salvar }) {
  const de = `da série ${serie.numero} de ${nome}`
  const [falta, setFalta] = useState(false)
  const mudarRepeticoes = (repeticoes) => {
    setFalta(repeticoes === 0)
    if (repeticoes !== 0) salvar(serie, { repeticoes, feita: serie.feita && repeticoes !== null })
  }
  const marcar = () => {
    const repeticoes = serie.repeticoes ?? repeticoesPadrao(alvo)
    if (!serie.feita && !repeticoes) return setFalta(true)
    setFalta(false)
    salvar(serie, { repeticoes, feita: !serie.feita })
  }
  return (
    <div>
      <div className="serie">
        <span className="num" title={serie.tipo === 'aquecimento' ? 'Aquecimento' : undefined}>{serie.tipo === 'aquecimento' ? 'A' : serie.numero}</span>
        <CampoNumero rotulo={`Carga ${de}`} valor={serie.carga} onValor={(carga) => salvar(serie, { carga })} />
        <CampoNumero rotulo={`Repetições ${de}`} inteiro valor={serie.repeticoes} placeholder={alvo} onValor={mudarRepeticoes} />
        <button className="marca-serie feita" aria-pressed={serie.feita} aria-label={`Série ${serie.numero} de ${nome} feita`} onClick={marcar}><Icone nome="certo" /></button>
      </div>
      {falta && <p className="erro" role="alert">× Informe quantas repetições você fez.</p>}
    </div>
  )
}

function Descanso({ fim, total, somar, encerrar }) {
  const faltam = () => Math.max(0, Math.ceil((fim - Date.now()) / 1000))
  const [resta, setResta] = useState(faltam)
  useEffect(() => {
    const t = setInterval(() => setResta(faltam()), 250)
    return () => clearInterval(t)
  }, [])
  const dois = (n) => String(n).padStart(2, '0')
  return (
    <section className="cartao pilha" aria-label="Descanso">
      <div className="linha entre">
        <div><p className="m" role="status">{resta ? 'Descanso' : 'Descanso encerrado'}</p><p className="relogio"><b>{dois(Math.floor(resta / 60))}:{dois(resta % 60)}</b></p></div>
        <div className="linha junto"><button className="btn sec" onClick={somar}>+15 s</button><button className="btn dis" onClick={encerrar}>{resta ? 'Pular' : 'Fechar'}</button></div>
      </div>
      <div className="barra"><i style={{ width: `${Math.min(100, (resta / total) * 100)}%` }} /></div>
    </section>
  )
}

export function Finalizar({ id }) {
  const executar = useExecutar()
  const estado = useDados(() => d.obterSessao(id), [id])
  const [esforco, setEsforco] = useState(null)
  const [comentario, setComentario] = useState('')
  const [erro, setErro] = useState(false)
  const [enviando, setEnviando] = useState(false)
  if (estado.dados?.fim) return <JaFinalizado />
  const enviar = async (e) => {
    e.preventDefault()
    if (!esforco) return setErro(true)
    if (enviando) return
    setEnviando(true)
    const ok = await executar(() => d.finalizarSessao(id, { esforco, comentario }), ({ enviado }) => enviado && 'Treino finalizado. Seu personal recebeu o feedback.')
    setEnviando(false)
    if (ok) location.hash = ok[0].enviado ? '#/evolucao' : '#/' // no início, um aviso explica o que falta enviar
  }
  return (
    <div className="estreita centro">
      <Tela titulo="Finalizar treino" voltar={`#/treino/${id}`}>
        <AvisoEnvio />
        <Carregar de={estado}>{(s) => {
          const feitas = s.series.filter((x) => x.feita)
          const pendentes = s.series.length - feitas.length
          const volume = feitas.reduce((t, x) => t + (x.tipo === 'aquecimento' ? 0 : (x.carga ?? 0) * x.repeticoes), 0)
          return <form className="pilha" onSubmit={enviar}>
            <div className="cartao"><h2>{s.nomeTreino}</h2><p>{plural(feitas.length, 'série feita', 'séries feitas')} de {s.series.length}{volume ? ` · ${formatarKg(volume)} kg no total` : ''}</p></div>
            {pendentes > 0 && <div className="cartao pilha" role="note"><p style={{ color: 'var(--c-warning)' }}>! {plural(pendentes, 'série não foi marcada', 'séries não foram marcadas')} e não {pendentes === 1 ? 'vai' : 'vão'} contar.</p><a className="link" href={`#/treino/${id}`}>Voltar ao treino</a></div>}
            <fieldset aria-describedby={erro ? 'erro-esforco' : undefined}><legend>Como foi o esforço?</legend>
              <div className="esforco">{ESFORCOS.map((nome, i) => <label key={nome}><input type="radio" name="esforco" checked={esforco === i + 1} onChange={() => { setEsforco(i + 1); setErro(false) }} />{i + 1} · {nome}</label>)}</div>
              {erro && <p className="erro" id="erro-esforco" role="alert">× Escolha o esforço para finalizar.</p>}
            </fieldset>
            <Campo como="textarea" rotulo="Comentário para o personal (opcional)" value={comentario} maxLength={1000} onChange={(e) => setComentario(e.target.value)} />
            <button className="btn pri" aria-disabled={enviando || undefined}>{enviando ? 'Enviando…' : 'Enviar e finalizar'}</button>
          </form>
        }}</Carregar>
      </Tela>
    </div>
  )
}

export function Evolucao() {
  const estado = useDados(async () => {
    const { id } = await d.usuarioAtual()
    const sessoes = await d.historico(id)
    return { sessoes, cargas: evolucaoCarga(sessoes) }
  })
  return (
    <Tela titulo="Evolução">
      <Carregar de={estado}>{({ sessoes, cargas }) => <>
        <div className="colunas"><Calendario dias={sessoes.map((s) => s.dia)} /><EvolucaoCarga exercicios={cargas} /></div>
        <h2>Treinos feitos</h2>
        <Historico sessoes={sessoes} />
      </>}</Carregar>
    </Tela>
  )
}
