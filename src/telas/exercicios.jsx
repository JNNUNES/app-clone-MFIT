import { useState } from 'react'
import * as d from '../dados.js'
import { EQUIPAMENTOS, GRUPOS } from '../regras.js'
import { Campo, Carregar, Confirmar, DialogoForm, Icone, plural, Tag, Tela, useDados, useExecutar, Vazio } from '../ui.jsx'

const Opcoes = ({ lista, vazio }) => <><option value="">{vazio}</option>{lista.map((x) => <option key={x}>{x}</option>)}</>

// Usada na tela de exercícios, no catálogo da administração e no editor de rotina (com aoEscolher).
export function ListaExercicios({ aoEscolher, aoEditar, vez = 0 }) {
  const executar = useExecutar()
  const [f, setF] = useState({ busca: '', grupo: '', equipamento: '', favoritos: false })
  const estado = useDados(async () => ({ lista: await d.listarExercicios(f), papel: (await d.usuarioAtual()).papel }), [f, vez])
  const mudar = (campo) => (e) => setF({ ...f, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const favoritar = async (e) => { if (await executar(() => d.favoritar(e.id, !e.favorito))) estado.recarregar() }
  const personal = estado.dados?.papel === 'personal'
  return (
    <div className="pilha">
      <div className="filtros">
        <Campo rotulo="Buscar exercício" type="search" value={f.busca} onChange={mudar('busca')} />
        <Campo como="select" rotulo="Grupo muscular" value={f.grupo} onChange={mudar('grupo')}><Opcoes lista={GRUPOS} vazio="Todos" /></Campo>
        <Campo como="select" rotulo="Equipamento" value={f.equipamento} onChange={mudar('equipamento')}><Opcoes lista={EQUIPAMENTOS} vazio="Todos" /></Campo>
      </div>
      {personal && <label className="opcao"><input type="checkbox" checked={f.favoritos} onChange={mudar('favoritos')} />Só favoritos</label>}
      <Carregar de={estado}>{({ lista }) => <>
        <p className="m" role="status">{plural(lista.length, 'exercício', 'exercícios')}</p>
        {lista.length ? <ul className={`limpa ${aoEscolher ? 'pilha' : 'colunas'}`}>{lista.map((e) => (
          <li key={e.id} className="cartao">
            <div className="linha entre">
              <div><h3>{e.nome}</h3><p className="m">{e.grupo} · {e.equipamento}</p></div>
              <div className="linha junto">
                {personal && <button className="btn icone-btn" aria-pressed={e.favorito} aria-label={`Favoritar ${e.nome}`} onClick={() => favoritar(e)}><span aria-hidden="true">{e.favorito ? '★' : '☆'}</span></button>}
                {aoEscolher && <button className="btn pri" onClick={() => aoEscolher(e)}>Adicionar<span className="so-leitor"> {e.nome}</span></button>}
                {aoEditar && e.editavel && <button className="btn sec" onClick={() => aoEditar(e)}>Editar<span className="so-leitor"> {e.nome}</span></button>}
              </div>
            </div>
            {!aoEscolher && e.instrucoes && <p className="m">{e.instrucoes}</p>}
            {e.criadoPor && <Tag tipo="info">Criado por você</Tag>}
          </li>
        ))}</ul> : <Vazio>Nenhum exercício com esses filtros.</Vazio>}
      </>}</Carregar>
    </div>
  )
}

export function TelaExercicios({ voltar }) {
  const executar = useExecutar()
  const [editando, setEditando] = useState(null)
  const [removendo, setRemovendo] = useState(null)
  const [vez, setVez] = useState(0)
  const pronto = () => { setEditando(null); setVez((n) => n + 1) }
  const salvar = async (dados) => { await d.salvarExercicio({ id: editando.id, ...dados }); pronto() }
  return (
    <Tela titulo="Exercícios" voltar={voltar} acoes={<button className="btn pri" onClick={() => setEditando({})}><Icone nome="mais" />Exercício</button>}>
      <ListaExercicios aoEditar={setEditando} vez={vez} />
      {editando && (
        <DialogoForm titulo={editando.id ? 'Editar exercício' : 'Novo exercício'} salvar={salvar} fechar={() => setEditando(null)}>
            <Campo rotulo="Nome" name="nome" defaultValue={editando.nome} required maxLength={80} />
            <Campo como="select" rotulo="Grupo muscular" name="grupo" defaultValue={editando.grupo ?? ''} required><Opcoes lista={GRUPOS} vazio="Escolha" /></Campo>
            <Campo como="select" rotulo="Equipamento" name="equipamento" defaultValue={editando.equipamento ?? ''} required><Opcoes lista={EQUIPAMENTOS} vazio="Escolha" /></Campo>
            <Campo como="textarea" rotulo="Instruções" name="instrucoes" defaultValue={editando.instrucoes} maxLength={500} />
            {editando.id && <button type="button" className="btn dis" onClick={() => { setRemovendo(editando); setEditando(null) }}>Remover do catálogo</button>}
        </DialogoForm>
      )}
      {removendo && <Confirmar titulo="Remover exercício" acao="Remover" perigo fechar={() => setRemovendo(null)} texto={`"${removendo.nome}" sai da busca. Rotinas e treinos que já o usam não mudam.`}
        confirmar={async () => { if (await executar(() => d.arquivarExercicio(removendo.id), 'Exercício removido.')) pronto() }} />}
    </Tela>
  )
}
