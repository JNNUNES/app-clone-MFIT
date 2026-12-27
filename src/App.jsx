import { useEffect, useState } from 'react'
import * as d from './dados.js'
import { Carregar, Icone, NOME_APP, ProvedorAvisos, Tela, useDados, useExecutar, Vazio } from './ui.jsx'
import { Alunos, FichaAluno, Feedbacks, Frequencia, InicioPersonal, Mais, Modelos } from './telas/personal.jsx'
import { Editor } from './telas/editor.jsx'
import { TelaExercicios } from './telas/exercicios.jsx'
import { Evolucao, Finalizar, InicioAluno, Treino } from './telas/aluno.jsx'
import { InicioAdmin, Pessoas } from './telas/admin.jsx'

export const PAPEIS = { personal: 'Personal', aluno: 'Aluno', admin: 'Administração' }

// Endereço "#/alunos/123" vira ['alunos', '123'].
const lerRota = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)

const MENUS = {
  personal: [['', 'Início', 'inicio'], ['alunos', 'Alunos', 'pessoa'], ['treinos', 'Treinos', 'treino'], ['feedbacks', 'Feedbacks', 'mensagem'], ['mais', 'Mais', 'menu']],
  aluno: [['', 'Início', 'inicio'], ['evolucao', 'Evolução', 'grafico'], ['conta', 'Conta', 'pessoa']],
  admin: [['', 'Início', 'inicio'], ['pessoas', 'Pessoas', 'pessoa'], ['catalogo', 'Exercícios', 'treino'], ['conta', 'Conta', 'menu']],
}
// Telas internas que acendem um item do menu.
const PAI = { rotina: 'treinos', exercicios: 'mais', frequencia: 'mais' }

function telaDe(papel, [nome = '', id, sub], sair) {
  const telas = {
    personal: {
      '': () => <InicioPersonal />,
      alunos: () => (id ? <FichaAluno id={id} /> : <Alunos />),
      treinos: () => <Modelos />,
      rotina: () => <Editor id={id} />,
      exercicios: () => <TelaExercicios voltar="#/mais" />,
      feedbacks: () => <Feedbacks />,
      frequencia: () => <Frequencia />,
      mais: () => <Mais sair={sair} />,
    },
    aluno: {
      '': () => <InicioAluno />,
      treino: () => (sub === 'fim' ? <Finalizar id={id} /> : <Treino id={id} />),
      evolucao: () => <Evolucao />,
      conta: () => <Conta sair={sair} />,
    },
    admin: {
      '': () => <InicioAdmin />,
      pessoas: () => <Pessoas soSemPersonal={id === 'sem-personal'} />,
      catalogo: () => <TelaExercicios />,
      conta: () => <Conta sair={sair} />,
    },
  }[papel]
  return Object.hasOwn(telas, nome) ? telas[nome]() : <Tela titulo="Página não encontrada"><Vazio acao={<a className="btn pri" href="#/">Ir para o início</a>}>Este endereço não existe no seu perfil.</Vazio></Tela>
}

function Conta({ sair }) {
  const estado = useDados(d.usuarioAtual)
  return (
    <Tela titulo="Conta">
      <Carregar de={estado}>{(u) => u && <div className="cartao pilha estreita"><h2>{u.nome}</h2><p className="m">{u.email} · {PAPEIS[u.papel]}</p><button className="btn sec inicio" onClick={sair}>Trocar de usuário</button></div>}</Carregar>
    </Tela>
  )
}

function Entrada({ aoEntrar }) {
  const estado = useDados(d.usuariosDemo)
  const executar = useExecutar()
  const entrar = async (id) => { const ok = await executar(() => d.entrar(id)); if (ok) aoEntrar(ok[0]) }
  return (
    <Tela titulo="Entrar" sobre={NOME_APP}>
      <p>Escolha um usuário fictício. Nesta demonstração não há senha, e tudo fica guardado só neste navegador.</p>
      <Carregar de={estado}>{(usuarios) => (
        <div className="colunas">{Object.entries(PAPEIS).map(([papel, nome]) => (
          <section key={papel} className="cartao pilha"><h2>{nome}</h2>
            {usuarios.filter((u) => u.papel === papel).map((u) => <button key={u.id} className="btn sec" onClick={() => entrar(u.id)}>{u.nome}</button>)}
          </section>
        ))}</div>
      )}</Carregar>
    </Tela>
  )
}

export function App() {
  const [usuario, setUsuario] = useState(undefined)
  const [rota, setRota] = useState(lerRota)
  useEffect(() => {
    d.usuarioAtual().then(setUsuario, () => setUsuario(null))
    const mudou = () => setRota(lerRota())
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])
  if (usuario === undefined) return null

  const sair = async () => { await d.sair(); location.hash = '#/'; setUsuario(null) }
  const entrar = (u) => { location.hash = '#/'; setRota([]); setUsuario(u) }
  const treinando = usuario?.papel === 'aluno' && rota[0] === 'treino'
  const ativo = PAI[rota[0]] ?? rota[0] ?? ''
  return (
    <ProvedorAvisos>
      <div className={usuario && !treinando ? 'com-nav' : ''}>
        <p className="demo">Demonstração com dados fictícios. Não cadastre pessoas reais.</p>
        {usuario && !treinando && (
          <nav className="nav" aria-label="Principal"><span className="marca">{NOME_APP}</span>
            {MENUS[usuario.papel].map(([caminho, nome, icone]) => <a key={caminho} href={`#/${caminho}`} aria-current={ativo === caminho ? 'page' : undefined}><Icone nome={icone} />{nome}</a>)}
          </nav>
        )}
        <div key={usuario ? usuario.id + rota.join('/') : 'entrada'}>{usuario ? telaDe(usuario.papel, rota, sair) : <Entrada aoEntrar={entrar} />}</div>
      </div>
    </ProvedorAvisos>
  )
}
