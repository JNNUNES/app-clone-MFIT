import { useState } from 'react'
import * as d from '../dados.js'
import { ContaDaPessoa } from './conta.jsx'
import { Campo, Carregar, Confirmar, FormPessoa, Icone, Numero, Tag, Tela, useDados, useExecutar, Vazio } from '../ui.jsx'

export function InicioAdmin() {
  const estado = useDados(d.resumoAdmin)
  return (
    <Tela titulo="Início" sobre="Administração">
      <Carregar de={estado}>{(r) => <>
        <div className="numeros">
          <Numero valor={r.personais} nome="personais ativos" href="#/pessoas" />
          <Numero valor={r.alunos} nome="alunos ativos" href="#/pessoas" />
          <Numero valor={r.semPersonal} nome="sem personal" href="#/pessoas/sem-personal" />
        </div>
        {r.semPersonal > 0 && <div className="cartao pilha"><Tag tipo="warning">Alunos sem personal</Tag><p>Defina quem atende cada um para que voltem a receber treinos.</p><a className="btn pri inicio" href="#/pessoas/sem-personal">Definir personal</a></div>}
        <p className="m">Treinos, feedbacks e dados de saúde não aparecem para a administração.</p>
      </>}</Carregar>
    </Tela>
  )
}

const Personais = ({ lista }) => <><option value="">Sem personal</option>{lista.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</>

export function Pessoas({ soSemPersonal }) {
  const executar = useExecutar()
  const [busca, setBusca] = useState('')
  const [papel, setPapel] = useState(soSemPersonal ? 'aluno' : '')
  const [semVinculo, setSemVinculo] = useState(!!soSemPersonal)
  const [form, setForm] = useState(null) // pessoa em edição, ou {} para nova
  const [desativar, setDesativar] = useState(null)
  const estado = useDados(async () => {
    const [lista, personais] = await Promise.all([d.listarPessoas({ busca, papel, semVinculo }), d.listarPessoas({ papel: 'personal' })])
    return { lista, personais: personais.filter((p) => p.ativo) }
  }, [busca, papel, semVinculo])
  const agir = async (fazer, texto) => { if (await executar(fazer, texto)) estado.recarregar() }
  return (
    <Tela titulo="Pessoas" acoes={<button className="btn pri" onClick={() => setForm({})}><Icone nome="mais" />Pessoa</button>}>
      <div className="filtros">
        <Campo rotulo="Buscar por nome ou e-mail" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
        <Campo como="select" rotulo="Perfil" value={papel} onChange={(e) => setPapel(e.target.value)}><option value="">Todos</option><option value="personal">Personal</option><option value="aluno">Aluno</option></Campo>
        <label className="opcao"><input type="checkbox" checked={semVinculo} onChange={(e) => setSemVinculo(e.target.checked)} />Só alunos sem personal</label>
      </div>
      <Carregar de={estado}>{({ lista, personais }) => <>
        {lista.length ? <ul className="colunas limpa">{lista.map((p) => (
          <li key={p.id} className="cartao pilha">
            <div className="linha entre"><div><h3>{p.nome}</h3><p className="m">{p.papel === 'personal' ? 'Personal' : 'Aluno'} · {p.email}</p></div>{p.ativo ? <Tag tipo="success">Ativo</Tag> : <Tag tipo="info">Inativo</Tag>}</div>
            <ContaDaPessoa pessoa={p} aoGerar={estado.recarregar} />
            {p.papel === 'aluno' && <Campo como="select" rotulo={`Personal de ${p.nome}`} value={p.personalId ?? ''} onChange={(e) => agir(() => d.trocarVinculo(p.id, e.target.value), 'Personal atualizado.')}><Personais lista={personais} /></Campo>}
            <div className="linha"><button className="btn sec" onClick={() => setForm(p)}>Editar<span className="so-leitor"> {p.nome}</span></button>
              {p.ativo ? <button className="btn dis" onClick={() => setDesativar(p)}>Desativar<span className="so-leitor"> {p.nome}</span></button>
                : <button className="btn dis" onClick={() => agir(() => d.definirAtivo(p.id, true), 'Cadastro reativado.')}>Reativar<span className="so-leitor"> {p.nome}</span></button>}</div>
          </li>
        ))}</ul> : <Vazio>{semVinculo && !busca ? 'Todos os alunos ativos têm personal.' : 'Ninguém encontrado com esses filtros.'}</Vazio>}
        {form && <FormPessoa titulo={form.id ? 'Editar cadastro' : 'Nova pessoa'} inicial={form} fechar={() => setForm(null)}
          extra={!form.id && <NovoPerfil personais={personais} />}
          salvar={async (dados) => { await d.salvarPessoa(dados); setForm(null); estado.recarregar() }} />}
      </>}</Carregar>
      {desativar && <Confirmar titulo="Desativar cadastro" acao="Desativar" perigo fechar={() => setDesativar(null)} confirmar={() => agir(() => d.definirAtivo(desativar.id, false), 'Cadastro desativado.')}
        texto={desativar.papel === 'personal' ? `${desativar.nome} deixa de entrar no app. Os alunos ficam sem personal e continuam com o treino atual.` : `${desativar.nome} deixa de entrar no app. O histórico fica guardado.`} />}
    </Tela>
  )
}

function NovoPerfil({ personais }) {
  const [papel, setPapel] = useState('aluno')
  return <>
    <Campo como="select" rotulo="Perfil" name="papel" value={papel} onChange={(e) => setPapel(e.target.value)}><option value="aluno">Aluno</option><option value="personal">Personal</option></Campo>
    {papel === 'aluno' && <Campo como="select" rotulo="Personal" name="personalId"><Personais lista={personais} /></Campo>}
  </>
}
