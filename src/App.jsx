import { useEffect, useRef, useState } from 'react'
import * as d from './dados.js'
import { Carregar, Icone, NOME_APP, ProvedorAvisos, Tela, Vazio } from './ui.jsx'
import { ConfirmarEmail, Conta, Convite, Entrar, EsqueciSenha, NovaSenha } from './telas/conta.jsx'
import { Alunos, FichaAluno, Feedbacks, Frequencia, InicioPersonal, Mais, Modelos } from './telas/personal.jsx'
import { Editor } from './telas/editor.jsx'
import { TelaExercicios } from './telas/exercicios.jsx'
import { Evolucao, Finalizar, InicioAluno, Treino } from './telas/aluno.jsx'
import { InicioAdmin, Pessoas } from './telas/admin.jsx'

// Endereço "#/alunos/123" vira ['alunos', '123'].
const lerRota = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean)

const MENUS = {
  personal: [['', 'Início', 'inicio'], ['alunos', 'Alunos', 'pessoa'], ['treinos', 'Treinos', 'treino'], ['feedbacks', 'Feedbacks', 'mensagem'], ['mais', 'Mais', 'menu']],
  aluno: [['', 'Início', 'inicio'], ['evolucao', 'Evolução', 'grafico'], ['conta', 'Conta', 'pessoa']],
  admin: [['', 'Início', 'inicio'], ['pessoas', 'Pessoas', 'pessoa'], ['catalogo', 'Exercícios', 'treino'], ['conta', 'Conta', 'menu']],
}
// Telas internas que acendem um item do menu.
const PAI = { rotina: 'treinos', exercicios: 'mais', frequencia: 'mais', conta: 'mais' }

function telaDe(papel, [nome = '', id, sub]) {
  const telas = {
    personal: {
      '': () => <InicioPersonal />,
      alunos: () => (id ? <FichaAluno id={id} /> : <Alunos />),
      treinos: () => <Modelos />,
      rotina: () => <Editor id={id} />,
      exercicios: () => <TelaExercicios voltar="#/mais" />,
      feedbacks: () => <Feedbacks />,
      frequencia: () => <Frequencia />,
      mais: () => <Mais />,
      conta: () => <Conta />,
    },
    aluno: {
      '': () => <InicioAluno />,
      treino: () => (sub === 'fim' ? <Finalizar id={id} /> : <Treino id={id} />),
      evolucao: () => <Evolucao />,
      conta: () => <Conta />,
    },
    admin: {
      '': () => <InicioAdmin />,
      pessoas: () => <Pessoas soSemPersonal={id === 'sem-personal'} />,
      catalogo: () => <TelaExercicios />,
      conta: () => <Conta />,
    },
  }[papel]
  return Object.hasOwn(telas, nome) ? telas[nome]() : <Tela titulo="Página não encontrada"><Vazio acao={<a className="btn pri" href="#/">Ir para o início</a>}>Este endereço não existe no seu perfil.</Vazio></Tela>
}

// Telas abertas por link, com ou sem alguém no app.
const PUBLICAS = { convite: Convite, esqueci: EsqueciSenha, confirmar: ConfirmarEmail, 'nova-senha': NovaSenha }

export function App() {
  const [conta, setConta] = useState({}) // { usuario } (null = ninguém entrou) ou { erro }
  const [rota, setRota] = useState(lerRota)
  const vez = useRef(0)
  const ultimo = useRef(null)
  const carregar = () => {
    const esta = ++vez.current
    const seAtual = (nova) => {
      if (esta !== vez.current) return
      if (nova.usuario === null && ultimo.current && !Object.hasOwn(PUBLICAS, lerRota()[0] ?? '')) location.hash = '#/' // o próximo a entrar não cai na tela de quem saiu
      ultimo.current = nova.usuario
      setConta(nova)
    }
    return d.usuarioAtual().then((usuario) => seAtual({ usuario }), (erro) => seAtual({ erro }))
  }
  useEffect(() => {
    const parar = d.aoMudarConta(carregar)
    const mudou = () => setRota(lerRota())
    addEventListener('hashchange', mudou)
    return () => { parar(); removeEventListener('hashchange', mudou) }
  }, [])

  const { usuario } = conta
  const Publica = Object.hasOwn(PUBLICAS, rota[0] ?? '') ? PUBLICAS[rota[0]] : null
  const dentro = usuario && !Publica
  const comMenu = dentro && !(usuario.papel === 'aluno' && rota[0] === 'treino')
  const noMenu = (caminho) => MENUS[usuario.papel].some(([c]) => c === caminho)
  const ativo = comMenu && (noMenu(rota[0] ?? '') ? rota[0] ?? '' : PAI[rota[0]])
  const conteudo = () => {
    if (Publica && usuario !== undefined) return <Publica key={rota[0]} codigo={rota[1] ?? ''} usuario={usuario} />
    if (dentro) return <div key={usuario.id + rota.join('/')}>{telaDe(usuario.papel, rota)}</div>
    if (usuario === null) return <Entrar />
    return <Tela titulo={NOME_APP}><Carregar de={{ erro: conta.erro, recarregar: carregar }} /></Tela>
  }
  return (
    <ProvedorAvisos>
      <div className={comMenu ? 'com-nav' : ''}>
        <p className="demo">Demonstração com dados fictícios. Não cadastre pessoas reais.</p>
        {comMenu && (
          <nav className="nav" aria-label="Principal"><span className="marca">{NOME_APP}</span>
            {MENUS[usuario.papel].map(([caminho, nome, icone]) => <a key={caminho} href={`#/${caminho}`} aria-current={ativo === caminho ? 'page' : undefined}><Icone nome={icone} />{nome}</a>)}
          </nav>
        )}
        {conteudo()}
      </div>
    </ProvedorAvisos>
  )
}
