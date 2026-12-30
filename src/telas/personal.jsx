import { useState } from 'react'
import * as d from '../dados.js'
import { diaLocal, evolucaoCarga, novoId, somarDias } from '../regras.js'
import { ContaDaPessoa } from './conta.jsx'
import { Calendario, Campo, Carregar, Confirmar, Dialogo, EvolucaoCarga, formatarDia, FormPessoa, Historico, Icone, Numero, plural, ResumoSessao, Tag, Tela, useDados, useExecutar, Vazio } from '../ui.jsx'

const SituacaoAluno = ({ aluno }) => {
  if (!aluno.ativo) return <Tag tipo="info">Arquivado</Tag>
  if (!aluno.temRotina) return <Tag tipo="warning">Sem rotina</Tag>
  if (aluno.diasParado >= 5) return <Tag tipo="urgent">{aluno.diasParado} dias parado</Tag>
  return <Tag tipo="success">Em dia</Tag>
}
const CartaoAluno = ({ aluno }) => (
  <li><a className="cartao linha entre" href={`#/alunos/${aluno.id}`}>
    <span><b>{aluno.nome}</b><br /><span className="m">{aluno.ultimoTreino ? `Último treino em ${formatarDia(aluno.ultimoTreino)}` : 'Ainda não treinou'}</span></span>
    <SituacaoAluno aluno={aluno} />
  </a></li>
)
const treinoNovo = () => ({ id: novoId(), nome: 'Treino A', itens: [] })

export function InicioPersonal() {
  const estado = useDados(d.resumoPersonal)
  return (
    <Tela titulo="Início" acoes={<a className="btn pri" href="#/alunos/novo"><Icone nome="mais" />Aluno</a>}>
      <Carregar de={estado}>{(r) => <>
        <div className="numeros">
          <Numero valor={r.alunosAtivos} nome="alunos ativos" href="#/alunos" />
          <Numero valor={r.treinosNaSemana} nome="treinos na semana" href="#/frequencia" />
          <Numero valor={r.semResposta} nome="sem resposta" href="#/feedbacks" />
        </div>
        <h2>Precisam de atenção</h2>
        {r.atencao.length ? <ul className="colunas limpa">{r.atencao.map((a) => <CartaoAluno key={a.id} aluno={a} />)}</ul>
          : <Vazio>{r.alunosAtivos ? 'Todos têm rotina e treinaram nos últimos dias.' : 'Cadastre o primeiro aluno para começar.'}</Vazio>}
      </>}</Carregar>
    </Tela>
  )
}

export function Alunos({ novo = false }) {
  const [busca, setBusca] = useState('')
  const [arquivados, setArquivados] = useState(false)
  const [criando, setCriando] = useState(novo)
  const estado = useDados(() => d.listarAlunos({ busca, arquivados }), [busca, arquivados])
  return (
    <Tela titulo="Alunos" acoes={<button className="btn pri" onClick={() => setCriando(true)}><Icone nome="mais" />Aluno</button>}>
      <Campo rotulo="Buscar por nome ou e-mail" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      <label className="opcao"><input type="checkbox" checked={arquivados} onChange={(e) => setArquivados(e.target.checked)} />Mostrar arquivados</label>
      <Carregar de={estado}>{(alunos) => (alunos.length ? <ul className="colunas limpa">{alunos.map((a) => <CartaoAluno key={a.id} aluno={a} />)}</ul>
        : <Vazio>{busca ? 'Nenhum aluno encontrado com essa busca.' : arquivados ? 'Nenhum aluno arquivado.' : 'Você ainda não tem alunos.'}</Vazio>)}</Carregar>
      {criando && <FormPessoa titulo="Novo aluno" fechar={() => setCriando(false)} salvar={async (dados) => { const a = await d.salvarPessoa(dados); location.hash = `#/alunos/${a.id}` }} />}
    </Tela>
  )
}

export function FichaAluno({ id }) {
  return id === 'novo' ? <Alunos novo /> : <Ficha id={id} />
}

function Ficha({ id }) {
  const executar = useExecutar()
  const [aberto, setAberto] = useState(null)
  const estado = useDados(async () => {
    const [aluno, rotinas, sessoes] = await Promise.all([d.obterAluno(id), d.listarRotinas(id), d.historico(id)])
    return { aluno, rotinas, sessoes, cargas: evolucaoCarga(sessoes) }
  }, [id])
  const fechar = () => setAberto(null)
  const mudarAtivo = async (ativo, texto) => { if (await executar(() => d.definirAtivo(id, ativo), texto)) estado.recarregar() }
  return (
    <Tela titulo={estado.dados?.aluno.nome ?? 'Aluno'} voltar="#/alunos">
      <Carregar de={estado}>{({ aluno, rotinas, sessoes, cargas }) => <>
        <div className="linha"><SituacaoAluno aluno={aluno} /><span className="m">{aluno.email}</span></div>
        <ContaDaPessoa pessoa={aluno} aoGerar={estado.recarregar} />
        <div className="linha">
          <button className="btn sec" onClick={() => setAberto('editar')}>Editar cadastro</button>
          {aluno.ativo ? <button className="btn dis" onClick={() => setAberto('arquivar')}>Arquivar</button>
            : <button className="btn pri" onClick={() => mudarAtivo(true, 'Aluno recuperado.')}>Recuperar aluno</button>}
        </div>
        <div className="linha entre"><h2>Rotinas</h2><button className="btn pri" onClick={() => setAberto('rotina')}><Icone nome="mais" />Rotina</button></div>
        {rotinas.length ? <ul className="colunas limpa">{rotinas.map((r) => (
          <li key={r.id} className="cartao pilha">
            <div className="linha entre"><h3>{r.nome || 'Rotina sem nome'}</h3><SituacaoRotina rotina={r} /></div>
            <p className="m">{plural(r.treinos.length, 'treino', 'treinos')}{r.versao ? ` · versão ${r.versao.numero}, de ${formatarDia(diaLocal(new Date(r.versao.publicadaEm)))}` : ''}</p>
            <div className="linha"><a className="link" href={`#/rotina/${r.id}`}>Abrir<span className="so-leitor"> {r.nome}</span></a>
              <button className="btn dis" onClick={() => executar(() => d.copiarRotina(r.id), 'Modelo salvo na biblioteca de treinos.')}>Salvar como modelo</button></div>
          </li>
        ))}</ul> : <Vazio>Este aluno ainda não tem rotina.</Vazio>}
        <h2>Acompanhamento</h2>
        <div className="colunas"><Calendario dias={sessoes.map((s) => s.dia)} /><EvolucaoCarga exercicios={cargas} /></div>
        <h2>Treinos feitos</h2>
        <Historico sessoes={sessoes} />
        {aberto === 'editar' && <FormPessoa titulo="Editar cadastro" inicial={aluno} fechar={fechar} salvar={async (dados) => { await d.salvarPessoa(dados); fechar(); estado.recarregar() }} />}
        {aberto === 'arquivar' && <Confirmar titulo="Arquivar aluno" acao="Arquivar" perigo fechar={fechar} confirmar={() => mudarAtivo(false, 'Aluno arquivado.')} texto={`${aluno.nome} deixa de entrar no app. O histórico fica guardado e volta se você recuperar o cadastro.`} />}
        {aberto === 'rotina' && <NovaRotina alunoId={id} fechar={fechar} />}
      </>}</Carregar>
    </Tela>
  )
}

export const SituacaoRotina = ({ rotina }) => {
  if (!rotina.alunoId) return <Tag tipo="info">Modelo</Tag>
  if (rotina.arquivada) return <Tag tipo="info">Anterior</Tag>
  if (!rotina.versao) return <Tag tipo="info">Rascunho</Tag>
  return rotina.alterada ? <Tag tipo="warning">Falta publicar</Tag> : <Tag tipo="success">Publicada</Tag>
}

function NovaRotina({ alunoId, fechar }) {
  const executar = useExecutar()
  const modelos = useDados(d.listarModelos)
  const criar = async (fazer) => { const ok = await executar(fazer); if (ok) location.hash = `#/rotina/${ok[0].id}` }
  return (
    <Dialogo titulo="Nova rotina" fechar={fechar}>
      <div className="pilha">
        <button className="btn pri" onClick={() => criar(() => d.salvarRascunho({ alunoId, nome: 'Nova rotina', treinos: [treinoNovo()] }))}>Começar do zero</button>
        <h3>Ou copiar um modelo</h3>
        <Carregar de={modelos}>{(lista) => (lista.length ? lista.map((m) => <button key={m.id} className="btn sec" onClick={() => criar(() => d.copiarRotina(m.id, alunoId))}>{m.nome}</button>)
          : <p className="m">Você ainda não tem modelos.</p>)}</Carregar>
      </div>
    </Dialogo>
  )
}

export function Modelos() {
  const executar = useExecutar()
  const estado = useDados(d.listarModelos)
  const [alvo, setAlvo] = useState(null) // { acao: 'excluir' | 'atribuir', modelo }
  const fechar = () => setAlvo(null)
  const criar = async () => { const ok = await executar(() => d.salvarRascunho({ nome: 'Novo modelo', treinos: [treinoNovo()] })); if (ok) location.hash = `#/rotina/${ok[0].id}` }
  const agir = async (fazer, texto) => { if (await executar(fazer, texto)) estado.recarregar() }
  return (
    <Tela titulo="Biblioteca de treinos" acoes={<button className="btn pri" onClick={criar}><Icone nome="mais" />Modelo</button>}>
      <p className="m">Um modelo é copiado para o aluno. Mudar o modelo depois não altera quem já recebeu.</p>
      <Carregar de={estado}>{(modelos) => (modelos.length ? <ul className="colunas limpa">{modelos.map((m) => (
        <li key={m.id} className="cartao pilha">
          <h3>{m.nome || 'Modelo sem nome'}</h3><p className="m">{m.treinos.map((t) => t.nome).join(', ')}</p>
          <div className="linha">
            <button className="btn sec" onClick={() => setAlvo({ acao: 'atribuir', modelo: m })}>Copiar para aluno</button>
            <a className="link" href={`#/rotina/${m.id}`}>Editar</a>
            <button className="btn dis" onClick={() => agir(() => d.copiarRotina(m.id), 'Modelo duplicado.')}>Duplicar</button>
            <button className="btn dis" onClick={() => setAlvo({ acao: 'excluir', modelo: m })}>Excluir</button>
          </div>
        </li>
      ))}</ul> : <Vazio>Crie um modelo ou salve a rotina de um aluno como modelo.</Vazio>)}</Carregar>
      {alvo?.acao === 'excluir' && <Confirmar titulo="Excluir modelo" acao="Excluir" perigo fechar={fechar} texto={`"${alvo.modelo.nome}" será apagado. As rotinas já copiadas continuam com os alunos.`} confirmar={() => agir(() => d.excluirModelo(alvo.modelo.id), 'Modelo excluído.')} />}
      {alvo?.acao === 'atribuir' && <EscolherAluno modelo={alvo.modelo} fechar={fechar} />}
    </Tela>
  )
}

function EscolherAluno({ modelo, fechar }) {
  const executar = useExecutar()
  const alunos = useDados(() => d.listarAlunos())
  const copiar = async (id) => { const ok = await executar(() => d.copiarRotina(modelo.id, id), 'Rotina copiada. Revise e publique.'); if (ok) location.hash = `#/rotina/${ok[0].id}` }
  return (
    <Dialogo titulo="Copiar para qual aluno?" fechar={fechar}>
      <Carregar de={alunos}>{(lista) => <div className="pilha">{lista.length ? lista.map((a) => <button key={a.id} className="btn sec" onClick={() => copiar(a.id)}>{a.nome}</button>) : <p className="m">Você ainda não tem alunos.</p>}</div>}</Carregar>
    </Dialogo>
  )
}

export function Feedbacks() {
  const [pendentes, setPendentes] = useState(true)
  const [limite, setLimite] = useState(50)
  const estado = useDados(() => d.listarFeedbacks({ pendentes, limite }), [pendentes, limite])
  return (
    <Tela titulo="Feedbacks">
      <label className="opcao"><input type="checkbox" checked={pendentes} onChange={(e) => setPendentes(e.target.checked)} />Só comentários sem resposta</label>
      <Carregar de={estado}>{({ lista, mais }) => (lista.length ? <><ul className="colunas limpa">{lista.map((s) => <Feedback key={s.id} sessao={s} aoResponder={estado.recarregar} />)}</ul>
        {mais && <button className="btn sec inicio" onClick={() => setLimite(limite + 50)}>Ver mais antigos</button>}</>
        : <Vazio>{pendentes ? 'Nenhum comentário esperando resposta.' : 'Os feedbacks aparecem quando um aluno finaliza um treino.'}</Vazio>)}</Carregar>
    </Tela>
  )
}

function Feedback({ sessao: s, aoResponder }) {
  const executar = useExecutar()
  const [texto, setTexto] = useState('')
  const enviar = async (e) => { e.preventDefault(); if (await executar(() => d.responderFeedback(s.id, texto), 'Resposta enviada.')) aoResponder() }
  return (
    <li className="cartao pilha">
      <div className="linha entre"><div><h3><a href={`#/alunos/${s.alunoId}`}>{s.nomeAluno}</a></h3><p className="m">{s.nomeTreino} · {formatarDia(s.dia)}</p></div><span className="m">esforço {s.esforco} de 5</span></div>
      {s.comentario ? <p className="fala">{s.comentario}</p> : <p className="m">Sem comentário.</p>}
      <ResumoSessao sessao={s} />
      {s.resposta ? <p className="fala"><span className="m">Sua resposta</span>{s.resposta}</p>
        : <form className="pilha" onSubmit={enviar}><Campo como="textarea" rotulo={`Responder a ${s.nomeAluno}`} value={texto} maxLength={1000} onChange={(e) => setTexto(e.target.value)} /><button className="btn pri inicio">Enviar resposta</button></form>}
    </li>
  )
}

export function Frequencia() {
  const hoje = diaLocal()
  const [de, setDe] = useState(somarDias(hoje, -29))
  const [ate, setAte] = useState(hoje)
  const estado = useDados(() => d.relatorioFrequencia(de, ate), [de, ate])
  return (
    <Tela titulo="Frequência" voltar="#/mais">
      <div className="filtros estreita" style={{ width: '100%' }}>
        <h2>Período</h2>
        <Campo rotulo="De" type="date" value={de} max={ate} onChange={(e) => setDe(e.target.value)} />
        <Campo rotulo="Até" type="date" value={ate} min={de} onChange={(e) => setAte(e.target.value)} />
      </div>
      <Carregar de={estado}>{(linhas) => (linhas.length ? (
        <div className="cartao estreita"><table><thead><tr><th scope="col">Aluno</th><th scope="col">Treinos feitos</th></tr></thead>
          <tbody>{linhas.map((l) => <tr key={l.id}><td><a href={`#/alunos/${l.id}`}>{l.nome}</a></td><td>{l.treinos}</td></tr>)}</tbody></table></div>
      ) : <Vazio>Você ainda não tem alunos.</Vazio>)}</Carregar>
    </Tela>
  )
}

export const Mais = () => (
  <Tela titulo="Mais">
    <div className="pilha estreita">
      <a className="cartao" href="#/exercicios"><h2>Exercícios</h2><p className="m">Buscar, favoritar e criar os seus</p></a>
      <a className="cartao" href="#/frequencia"><h2>Frequência</h2><p className="m">Treinos de cada aluno no período</p></a>
      <a className="cartao" href="#/conta"><h2>Conta</h2><p className="m">Seus dados, sair e cancelar cadastro</p></a>
    </div>
  </Tela>
)
