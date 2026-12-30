import { useState, useSyncExternalStore } from 'react'
import * as d from '../dados.js'
import { Campo, CampoSenha, Carregar, Confirmar, Dialogo, Formulario, Icone, NOME_APP, Tag, Tela, useDados, useExecutar } from '../ui.jsx'

const AO_CANCELAR = {
  aluno: 'Seu cadastro, seus treinos feitos e suas mensagens serão apagados. Seu personal também deixa de vê-los.',
  personal: 'Seu cadastro, seus modelos e seus exercícios serão apagados. Seus alunos ficam sem personal e mantêm o treino atual e o histórico.',
  admin: 'Seu cadastro será apagado. As outras pessoas continuam usando o app.',
}
const PAPEIS = { personal: 'Personal', aluno: 'Aluno', admin: 'Administração' }
export const useFila = () => useSyncExternalStore(d.ouvirFila, d.situacaoDaFila)

const Fora = ({ titulo, children }) => <div className="estreita centro"><Tela titulo={titulo} sobre={NOME_APP}>{children}</Tela></div>
const irParaInicio = () => location.replace('#/') // o link do e-mail não fica no histórico

export function Entrar() {
  const motivo = d.motivoDaSaida()
  return (
    <Fora titulo="Entrar">
      {motivo && <p className="cartao" role="status">{motivo}</p>}
      <div className="cartao pilha">
        <Formulario botao="Entrar" enviar={({ email, senha }) => d.entrar(email, senha)}>
          <Campo rotulo="E-mail" name="email" type="email" autoComplete="username" />
          <CampoSenha />
        </Formulario>
        <a className="link" href="#/esqueci">Esqueci a senha</a>
      </div>
      <p className="m">Ainda não tem conta? Peça o link de convite ao seu personal.</p>
    </Fora>
  )
}

const CONVITE_RUIM = {
  vencido: 'Este convite venceu. Peça outro link a quem convidou você.',
  usado: 'Este convite já foi usado. Se a conta é sua, entre com seu e-mail e senha.',
  invalido: 'Este convite não existe ou foi trocado por outro mais novo. Peça o link a quem convidou você.',
}
export function Convite({ codigo, usuario }) {
  const estado = useDados(() => d.verConvite(codigo), [codigo])
  const [enviado, setEnviado] = useState(false)
  if (usuario) return (
    <Fora titulo="Convite"><div className="cartao pilha"><p>Você está usando a conta de {usuario.nome}. Saia dela para aceitar este convite.</p>
      <div className="linha"><button className="btn pri" onClick={d.sair}>Sair e continuar</button><a className="btn sec" href="#/">Ficar nesta conta</a></div></div></Fora>
  )
  return (
    <Fora titulo={enviado ? 'Confirme seu e-mail' : 'Convite'}>
      <Carregar de={estado}>{(c) => (c.situacao !== 'valido' ? <div className="cartao pilha"><p>{CONVITE_RUIM[c.situacao]}</p><a className="link" href="#/">Ir para Entrar</a></div>
        : enviado ? <p className="cartao" role="status">Enviamos um link para {c.email}. Abra o e-mail e toque no link para ativar sua conta.</p>
          : <div className="cartao pilha"><div><h2>Olá, {c.nome}</h2><p>Crie uma senha para entrar com o e-mail {c.email}.</p></div>
            <Formulario botao="Criar conta" enviar={async ({ senha }) => { await d.criarConta(c.email, senha, codigo); setEnviado(true) }}>
              <input type="hidden" name="email" value={c.email} autoComplete="username" readOnly />
              <CampoSenha nova />
            </Formulario></div>)}</Carregar>
    </Fora>
  )
}

export function EsqueciSenha() {
  const [enviado, setEnviado] = useState(false)
  return (
    <Fora titulo="Esqueci a senha">
      {enviado ? <p className="cartao" role="status">Se este e-mail tiver uma conta, o link para criar outra senha chega em instantes.</p>
        : <div className="cartao"><Formulario botao="Enviar link" enviar={async ({ email }) => { await d.pedirNovaSenha(email); setEnviado(true) }}><Campo rotulo="E-mail" name="email" type="email" autoComplete="username" /></Formulario></div>}
      <a className="link" href="#/">Voltar para Entrar</a>
    </Fora>
  )
}

// Precisa de um toque: alguns serviços de e-mail abrem os links sozinhos e gastariam o código.
export const ConfirmarEmail = ({ codigo }) => (
  <Fora titulo="Confirmar e-mail">
    <div className="cartao pilha"><p>Falta um toque para ativar sua conta.</p><Formulario botao="Confirmar e entrar" enviar={async () => { await d.confirmarEmail(codigo); irParaInicio() }} /></div>
    <p className="m">Se o link venceu, entre com seu e-mail e senha: enviaremos outro.</p>
  </Fora>
)
export const NovaSenha = ({ codigo }) => (
  <Fora titulo="Criar nova senha">
    <div className="cartao"><Formulario botao="Salvar e entrar" enviar={async ({ senha }) => { await d.trocarSenha(codigo, senha); irParaInicio() }}><CampoSenha rotulo="Nova senha" nova /></Formulario></div>
    <a className="link" href="#/esqueci">Pedir outro link</a>
  </Fora>
)

export function Conta() {
  const estado = useDados(d.usuarioAtual)
  const { pendentes } = useFila()
  const [janela, setJanela] = useState(null) // sair | cancelar
  return (
    <Tela titulo="Conta">
      <Carregar de={estado}>{(u) => u && <div className="cartao pilha estreita">
        <div><h2>{u.nome}</h2><p className="m">{u.email} · {PAPEIS[u.papel]}</p></div>
        <button className="btn sec inicio" onClick={() => (pendentes ? setJanela('sair') : d.sair())}>Sair</button>
        <button className="btn dis inicio" onClick={() => setJanela('cancelar')}>Cancelar cadastro</button>
        {janela === 'cancelar' && (
          <Dialogo titulo="Cancelar cadastro" fechar={() => setJanela(null)}>
            <Formulario botao="Apagar meu cadastro" perigo enviar={({ senha }) => d.cancelarCadastro(senha)}>
              <p>{AO_CANCELAR[u.papel]} Não dá para desfazer.</p>
              <CampoSenha rotulo="Sua senha, para confirmar" />
            </Formulario>
          </Dialogo>
        )}
      </div>}</Carregar>
      {janela === 'sair' && <Confirmar titulo="Treino por enviar" acao="Sair mesmo assim" fechar={() => setJanela(null)} confirmar={d.sair}
        texto="Parte do seu treino ainda não chegou ao servidor. Ela continua guardada neste aparelho e só será enviada quando você entrar aqui de novo." />}
    </Tela>
  )
}

export function ContaDaPessoa({ pessoa, aoGerar }) {
  const executar = useExecutar()
  const [link, setLink] = useState('')
  const [gerando, setGerando] = useState(false)
  const gerar = async () => {
    setGerando(true)
    const ok = await executar(() => d.gerarConvite(pessoa.id))
    setGerando(false)
    if (ok) { setLink(`${location.origin}${location.pathname}#/convite/${ok[0].codigo}`); aoGerar() }
  }
  const copiar = async (e) => {
    const campo = e.currentTarget.form.elements.link
    campo.select()
    await executar(() => navigator.clipboard.writeText(link).catch(() => { throw new d.ErroApp('Não foi possível copiar sozinho. O link está selecionado: copie por ele.') }), 'Link copiado.')
  }
  return <>
    <div className="linha"><Tag tipo={pessoa.conta.tipo}>{pessoa.conta.texto}</Tag>
      {pessoa.ativo && !pessoa.conta.ativa && <button className="btn sec" disabled={gerando} onClick={gerar}>Copiar link de convite<span className="so-leitor"> de {pessoa.nome}</span></button>}</div>
    {link && <Dialogo titulo={`Convite de ${pessoa.nome}`} fechar={() => setLink('')}>
      <form className="pilha" onSubmit={(e) => e.preventDefault()}>
        <p>Envie este link só para {pessoa.nome}. Ele vale por 7 dias, serve uma vez, e o link anterior deixou de valer.</p>
        <Campo rotulo="Link de convite" name="link" value={link} readOnly onFocus={(e) => e.target.select()} />
        <button type="button" className="btn pri" onClick={copiar}><Icone nome="certo" />Copiar link</button>
      </form>
    </Dialogo>}
  </>
}
