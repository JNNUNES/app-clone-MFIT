import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ErroApp, ErroConexao } from './erros.js'
import { diaLocal, inicioDaSemana, lerNumero, somarDias } from './regras.js'

export const NOME_APP = document.title

const DESENHOS = {
  inicio: 'M3 11l9-8 9 8v10H3z', pessoa: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  treino: 'M3 9v6M7 6v12M17 6v12M21 9v6M7 12h10', mensagem: 'M4 4h16v12H9l-5 4z', menu: 'M4 7h16M4 12h16M4 17h16',
  grafico: 'M3 20h18M5 15l5-5 4 3 6-8', certo: 'M5 12l5 5 9-10', sobe: 'M6 15l6-6 6 6', desce: 'M6 9l6 6 6-6',
  fecha: 'M6 6l12 12M18 6L6 18', mais: 'M12 5v14M5 12h14', volta: 'M15 5l-7 7 7 7', avanca: 'M9 5l7 7-7 7',
}
export const Icone = ({ nome }) => <svg className="icone" viewBox="0 0 24 24" aria-hidden="true"><path d={DESENHOS[nome]} /></svg>

// ---- datas
const comoData = (dia) => new Date(dia + 'T12:00:00')
export const formatarDia = (dia, opcoes = { day: '2-digit', month: '2-digit', year: 'numeric' }) => comoData(dia).toLocaleDateString('pt-BR', opcoes)
export const formatarKg = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

// ---- dados e avisos
export function useDados(buscar, dependencias = []) {
  const [estado, setEstado] = useState({})
  const [vez, setVez] = useState(0)
  const jaBuscou = useRef(false)
  useEffect(() => {
    let vivo = true
    // Depois da primeira vez, espera um instante: digitar uma busca não vira uma consulta por letra.
    const t = setTimeout(() => buscar().then((dados) => vivo && setEstado({ dados }), (erro) => vivo && setEstado({ erro })), jaBuscou.current ? 150 : 0)
    jaBuscou.current = true
    return () => { vivo = false; clearTimeout(t) }
  }, [...dependencias, vez])
  return { ...estado, recarregar: useCallback(() => setVez((n) => n + 1), []) }
}

const mensagemDe = (erro) => {
  if (erro instanceof ErroApp) return erro.message
  console.error(erro)
  return 'Algo deu errado. Recarregue a página e tente de novo.'
}

export function Carregar({ de, children }) {
  if (de.erro) return <div className="cartao pilha inicio" role="alert"><p>{mensagemDe(de.erro)}</p>
    {de.erro instanceof ErroConexao ? <button className="btn sec" onClick={de.recarregar}>Tentar de novo</button> : <a className="link" href="#/">Voltar ao início</a>}</div>
  if (de.dados === undefined) return <p className="m" role="status">Carregando…</p>
  return children(de.dados)
}

const Avisos = createContext(null)
export function ProvedorAvisos({ children }) {
  const [aviso, setAviso] = useState(null)
  useEffect(() => {
    if (!aviso || aviso.erro) return
    const t = setTimeout(() => setAviso(null), 5000)
    return () => clearTimeout(t)
  }, [aviso])
  return (
    <Avisos.Provider value={setAviso}>
      {children}
      <div className="avisos" role="status">{aviso && !aviso.erro && <div className="aviso"><Icone nome="certo" /><span>{aviso.texto}</span></div>}</div>
      <div className="avisos" role="alert">{aviso?.erro && (
        <div className="aviso erro"><span>{aviso.texto}</span><button className="btn icone-btn" aria-label="Fechar aviso" onClick={() => setAviso(null)}><Icone nome="fecha" /></button></div>
      )}</div>
    </Avisos.Provider>
  )
}
// "sucesso" pode ser um texto ou uma função do resultado.
// Executa uma ação de dados; devolve [resultado] se deu certo e null se falhou, já avisando o usuário.
export function useExecutar() {
  const avisar = useContext(Avisos)
  return useCallback(async (fazer, sucesso) => {
    try {
      const resultado = await fazer()
      const texto = typeof sucesso === 'function' ? sucesso(resultado) : sucesso
      avisar(texto ? { texto } : null)
      return [resultado]
    } catch (erro) {
      avisar({ texto: mensagemDe(erro), erro: true })
      return null
    }
  }, [avisar])
}

// ---- estrutura
export function Tela({ titulo, sobre, voltar, acoes, children }) {
  const h1 = useRef(null)
  useEffect(() => {
    document.title = `${titulo} · ${NOME_APP}`
  }, [titulo])
  useEffect(() => { window.scrollTo(0, 0); h1.current.focus({ preventScroll: true }) }, [])
  return (
    <main className="tela">
      <header className="topo">
        {voltar && <a className="btn icone-btn" href={voltar} aria-label="Voltar"><Icone nome="volta" /></a>}
        <div className="titulo">{sobre && <p className="m">{sobre}</p>}<h1 ref={h1} tabIndex={-1}>{titulo}</h1></div>
        {acoes}
      </header>
      {children}
    </main>
  )
}

const SIMBOLOS = { success: '✓', warning: '!', urgent: '▲', danger: '×', info: 'i' }
export const Tag = ({ tipo, children }) => <span className="tag" style={{ color: `var(--c-${tipo})` }}><span aria-hidden="true">{SIMBOLOS[tipo]}</span>{children}</span>
export const Vazio = ({ children, acao }) => <div className="cartao vazio"><p className="m">{children}</p>{acao}</div>
export const Numero = ({ valor, nome, href }) => {
  const dentro = <><b>{valor}</b><span className="m">{nome}</span></>
  return href ? <a className="cartao" href={href}>{dentro}</a> : <div className="cartao">{dentro}</div>
}

export function Campo({ rotulo, erro, como: Como = 'input', children, ...resto }) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <Como id={id} aria-invalid={erro ? true : undefined} aria-describedby={erro ? id + 'e' : undefined} {...resto}>{children}</Como>
      {erro && <span className="erro" id={id + 'e'}>× {erro}</span>}
    </div>
  )
}

// Texto livre enquanto digita; só entrega valores válidos (número ou null).
export function CampoNumero({ rotulo, valor, onValor, inteiro, ...resto }) {
  const paraTexto = (v) => (v === null ? '' : String(v).replace('.', ','))
  const [texto, setTexto] = useState(paraTexto(valor))
  const invalido = (n) => Number.isNaN(n) || (inteiro && n !== null && !Number.isInteger(n))
  useEffect(() => { setTexto((t) => (lerNumero(t) === valor || invalido(lerNumero(t)) ? t : paraTexto(valor))) }, [valor])
  const ruim = invalido(lerNumero(texto))
  return (
    <div>
      <input
        aria-label={rotulo} inputMode={inteiro ? 'numeric' : 'decimal'} autoComplete="off" value={texto} aria-invalid={ruim || undefined}
        onChange={(e) => { setTexto(e.target.value); const n = lerNumero(e.target.value); if (!invalido(n)) onValor(n) }}
        {...resto}
      />
      {ruim && <span className="erro" role="alert">× Inválido</span>}
    </div>
  )
}

export function Dialogo({ titulo, fechar, children }) {
  const ref = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialogo = ref.current
    dialogo.showModal()
    return () => dialogo.close() // devolve o foco ao botão de origem
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={() => ref.current && !ref.current.open && fechar()}>
      <header className="topo"><h2 id={id} className="titulo">{titulo}</h2><button className="btn icone-btn" aria-label="Fechar" onClick={fechar}><Icone nome="fecha" /></button></header>
      {children}
    </dialog>
  )
}
export const Confirmar = ({ titulo, texto, acao, perigo, confirmar, fechar }) => (
  <Dialogo titulo={titulo} fechar={fechar}>
    <p>{texto}</p>
    <div className="linha fim"><button className="btn sec" onClick={fechar}>Cancelar</button><button className={`btn ${perigo ? 'per' : 'pri'}`} onClick={() => { fechar(); confirmar() }}>{acao}</button></div>
  </Dialogo>
)

// O erro aparece dentro do formulário: numa janela, um aviso ficaria atrás dela.
export function Formulario({ botao = 'Salvar', perigo, enviar, children }) {
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const aoEnviar = async (e) => {
    e.preventDefault()
    if (enviando) return
    setErro('')
    setEnviando(true)
    try { await enviar(Object.fromEntries(new FormData(e.target))) } catch (falha) { setErro(mensagemDe(falha)) }
    setEnviando(false)
  }
  return (
    <form className="pilha" onSubmit={aoEnviar} noValidate>
      {children}
      {erro && <p className="erro" role="alert">× {erro}</p>}
      <button className={`btn ${perigo ? 'per' : 'pri'}`} aria-disabled={enviando || undefined}>{enviando ? 'Aguarde…' : botao}</button>
    </form>
  )
}
export const DialogoForm = ({ titulo, salvar, fechar, children }) => <Dialogo titulo={titulo} fechar={fechar}><Formulario enviar={salvar}>{children}</Formulario></Dialogo>

export function CampoSenha({ rotulo = 'Senha', nova }) {
  const [mostrar, setMostrar] = useState(false)
  return <>
    <Campo rotulo={rotulo} name="senha" type={mostrar ? 'text' : 'password'} autoComplete={nova ? 'new-password' : 'current-password'} />
    {nova && <p className="m">Use 10 caracteres ou mais.</p>}
    <label className="opcao"><input type="checkbox" checked={mostrar} onChange={(e) => setMostrar(e.target.checked)} />Mostrar senha</label>
  </>
}

export const FormPessoa = ({ titulo, inicial, extra, salvar, fechar }) => (
  <DialogoForm titulo={titulo} fechar={fechar} salvar={(dados) => salvar({ id: inicial?.id, ...dados })}>
    <Campo rotulo="Nome" name="nome" defaultValue={inicial?.nome} maxLength={80} autoComplete="off" />
    {inicial?.conta?.ativa ? <p className="m">O e-mail {inicial.email} é o login da pessoa e não muda por aqui.</p>
      : <Campo rotulo="E-mail" name="email" type="email" defaultValue={inicial?.email} autoComplete="off" />}
    {extra}
  </DialogoForm>
)

// ---- acompanhamento
export function Calendario({ dias }) {
  const hoje = diaLocal()
  const [mes, setMes] = useState(null) // null = semana atual
  const feitos = new Set(dias)
  const primeiro = mes ? inicioDaSemana(mes) : inicioDaSemana(hoje)
  const mudar = (n) => { const d = comoData(mes); setMes(diaLocal(new Date(d.getFullYear(), d.getMonth() + n, 1))) }
  const ultimoDoMes = mes && diaLocal(new Date(comoData(mes).getFullYear(), comoData(mes).getMonth() + 1, 0))
  const casas = Array.from({ length: mes ? 42 : 7 }, (_, i) => somarDias(primeiro, i)).filter((d, i) => !mes || i < 7 || somarDias(primeiro, i - (i % 7)) <= ultimoDoMes)
  const dentro = (d) => !mes || d.slice(0, 7) === mes.slice(0, 7)
  const total = casas.filter((d) => dentro(d) && feitos.has(d)).length
  return (
    <section className="cartao pilha" aria-label="Calendário de frequência">
      <div className="linha entre">
        <p><b className="capital">{mes ? formatarDia(mes, { month: 'long', year: 'numeric' }) : 'Esta semana'}</b><span className="m"> · {plural(total, 'dia com treino', 'dias com treino')}</span></p>
        {mes && <div className="linha junto"><button className="btn icone-btn" aria-label="Mês anterior" onClick={() => mudar(-1)}><Icone nome="volta" /></button><button className="btn icone-btn" aria-label="Próximo mês" disabled={mes.slice(0, 7) >= hoje.slice(0, 7)} onClick={() => mudar(1)}><Icone nome="avanca" /></button></div>}
      </div>
      <ol className="dias">
        {casas.map((d, i) => (
          <li key={d} className={dentro(d) ? '' : 'fora'}>
            {i < 7 && <span className="m" aria-hidden="true">{formatarDia(d, { weekday: 'narrow' })}</span>}
            <span className={`dia ${feitos.has(d) && dentro(d) ? 'feito' : ''} ${d === hoje ? 'hoje' : ''}`}>
              <span aria-hidden="true">{Number(d.slice(8))}{feitos.has(d) && dentro(d) ? ' ✓' : ''}</span>
              <span className="so-leitor">{formatarDia(d)}{feitos.has(d) ? ', treinou' : ''}</span>
            </span>
          </li>
        ))}
      </ol>
      <button className="btn dis inicio" onClick={() => setMes(mes ? null : hoje.slice(0, 8) + '01')}>{mes ? 'Ver só a semana' : 'Ver o mês'}</button>
    </section>
  )
}

function Grafico({ nome, pontos }) {
  const cargas = pontos.map((p) => p.carga)
  const min = Math.min(...cargas)
  const max = Math.max(...cargas)
  const x = (i) => (pontos.length === 1 ? 160 : 44 + (i * 256) / (pontos.length - 1))
  const y = (c) => (max === min ? 60 : 100 - ((c - min) * 80) / (max - min))
  const resumo = pontos.length === 1 ? `Um registro, ${formatarKg(max)} kg` : `De ${formatarKg(cargas[0])} para ${formatarKg(cargas.at(-1))} kg em ${pontos.length} treinos`
  return (
    <svg className="grafico" viewBox="0 0 320 124" role="img" aria-label={`${nome}. ${resumo}`}>
      {[...new Set([min, max])].map((c) => <g key={c}><path className="grade" d={`M40 ${y(c)}H306`} /><text x="34" y={y(c) + 4} textAnchor="end">{formatarKg(c)}</text></g>)}
      <path className="traco" d={pontos.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.carga)}`).join('')} />
      {pontos.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.carga)} r="4"><title>{`${formatarDia(p.dia)}: ${formatarKg(p.carga)} kg`}</title></circle>)}
      <text x={x(0)} y="120" textAnchor={pontos.length === 1 ? 'middle' : 'start'}>{formatarDia(pontos[0].dia, { day: '2-digit', month: '2-digit' })}</text>
      {pontos.length > 1 && <text x="306" y="120" textAnchor="end">{formatarDia(pontos.at(-1).dia, { day: '2-digit', month: '2-digit' })}</text>}
    </svg>
  )
}
export function EvolucaoCarga({ exercicios }) {
  const [id, setId] = useState(null)
  const atual = exercicios.find((e) => e.exercicioId === id) ?? exercicios[0]
  if (!atual) return <Vazio>A evolução de carga aparece depois do primeiro treino com peso registrado.</Vazio>
  return (
    <section className="cartao pilha" aria-label="Evolução de carga">
      <Campo como="select" rotulo="Evolução de carga" value={atual.exercicioId} onChange={(e) => setId(e.target.value)}>
        {exercicios.map((e) => <option key={e.exercicioId} value={e.exercicioId}>{e.nome}</option>)}
      </Campo>
      <p className="m">Maior carga de cada treino, em kg</p>
      <Grafico nome={atual.nome} pontos={atual.pontos} />
      <details><summary>Ver em tabela</summary>
        <table><thead><tr><th scope="col">Dia</th><th scope="col">Carga (kg)</th><th scope="col">Repetições</th></tr></thead>
          <tbody>{atual.pontos.toReversed().map((p, i) => <tr key={i}><td>{formatarDia(p.dia)}</td><td>{formatarKg(p.carga)}</td><td>{p.repeticoes}</td></tr>)}</tbody></table>
      </details>
    </section>
  )
}

export function ResumoSessao({ sessao }) {
  const feitas = sessao.series.filter((s) => s.feita)
  return (
    <details><summary>{plural(feitas.length, 'série feita', 'séries feitas')} de {sessao.series.length}</summary>
      <ul className="lista-simples">{sessao.series.map((s) => (
        <li key={s.itemId + s.numero}><span>{s.nome}, série {s.numero}{s.tipo === 'aquecimento' ? ' (aquecimento)' : ''}</span>
          <span className="m">{s.feita ? `${s.carga === null ? '' : formatarKg(s.carga) + ' kg × '}${s.repeticoes} rep.` : 'não feita'}</span></li>
      ))}</ul>
    </details>
  )
}
export const Historico = ({ sessoes }) => (sessoes.length ? (
  <ul className="pilha limpa">{sessoes.map((s) => (
    <li key={s.id} className="cartao pilha">
      <div className="linha entre"><div><h3>{s.nomeTreino}</h3><p className="m">{formatarDia(s.dia)}</p></div><span className="m">esforço {s.esforco} de 5</span></div>
      <ResumoSessao sessao={s} />
      {s.comentario && <p className="fala"><span className="m">Comentário do aluno</span>{s.comentario}</p>}
      {s.resposta && <p className="fala"><span className="m">Resposta do personal</span>{s.resposta}</p>}
    </li>
  ))}</ul>
) : <Vazio>Nenhum treino feito ainda.</Vazio>)
