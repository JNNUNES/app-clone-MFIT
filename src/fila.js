// Treino em andamento: cada mudança é gravada no aparelho e enviada ao banco em ordem.
// Não conhece o banco: recebe a função de envio, que pode repetir o mesmo envio sem efeito dobrado.
import { ErroApp, ErroConexao } from './erros.js'

export function criarFila({ chave, armazem, enviar, aoMudar = () => {}, travar = (f) => f() }) {
  let semConexao = false
  let emCurso = null
  let parou = false // por falta de conexão ou recusa

  // Sempre lê do aparelho: outra aba pode ter mudado.
  const ler = () => {
    try {
      const copia = JSON.parse(armazem.getItem(chave))
      return copia?.sessao?.id && Array.isArray(copia.envios) ? copia : null
    } catch { return null }
  }
  const gravar = (copia) => {
    try {
      if (copia) armazem.setItem(chave, JSON.stringify(copia))
      else armazem.removeItem(chave)
    } catch { throw new ErroApp('Não foi possível salvar neste navegador. Libere espaço e tente de novo.') }
    aoMudar()
  }
  const acrescentar = (copia, envio, mesma = () => false) =>
    gravar({ sessao: copia.sessao, envios: [...copia.envios.filter((e) => !mesma(e)), { id: crypto.randomUUID(), ...envio }] })

  async function esvaziar() {
    parou = false
    for (let copia = ler(); copia?.envios.length; copia = ler()) {
      const [envio] = copia.envios
      try { await enviar(copia.sessao.id, envio) } catch (erro) {
        parou = true
        semConexao = erro instanceof ErroConexao
        if (!semConexao && !(erro instanceof ErroApp)) console.error(erro)
        const atual = ler()
        if (atual) gravar({ ...atual, recusa: semConexao ? undefined : erro instanceof ErroApp ? erro.message : 'O servidor não aceitou este registro.' })
        return
      }
      semConexao = false
      const depois = ler()
      if (!depois) return
      // Tira só o que foi enviado: a série pode ter mudado de novo nesse meio-tempo.
      const envios = depois.envios.filter((e) => e.id !== envio.id)
      gravar(envios.length || !depois.sessao.fim ? { sessao: depois.sessao, envios } : null)
    }
  }

  // Uma vez por vez. Quem chama durante um envio espera o mesmo, que já leva as mudanças novas.
  function enviarTudo() {
    emCurso ??= Promise.resolve(travar(esvaziar)).finally(() => {
      emCurso = null
      if (!parou && ler()?.envios.length) return enviarTudo() // chegou uma mudança no instante em que terminava
    })
    return emCurso
  }

  return {
    abrir(sessao) {
      const copia = ler()
      if (copia?.envios.length) {
        if (copia.sessao.id === sessao.id) return
        throw new ErroApp('O treino anterior ainda não foi enviado. Conecte à internet para enviar antes de começar outro.')
      }
      gravar({ sessao, envios: [] })
    },
    atual: () => ler()?.sessao ?? null,
    serie(itemId, numero, valores) {
      const copia = ler()
      const mesma = (s) => s.itemId === itemId && s.numero === numero
      copia.sessao.series = copia.sessao.series.map((s) => (mesma(s) ? { ...s, ...valores } : s))
      acrescentar(copia, { tipo: 'serie', itemId, numero, ...valores }, (e) => e.tipo === 'serie' && mesma(e))
    },
    finalizar({ esforco, comentario }) {
      const copia = ler()
      const fim = new Date().toISOString()
      Object.assign(copia.sessao, { fim, esforco, comentario })
      acrescentar(copia, { tipo: 'fim', esforco, comentario, fim })
    },
    enviarTudo,
    apagar: () => gravar(null),
    estado() {
      const copia = ler()
      const pendentes = copia?.envios.length ?? 0
      return { pendentes, semConexao: semConexao && pendentes > 0, recusa: copia?.recusa ?? null, sessao: copia && { id: copia.sessao.id, nome: copia.sessao.nomeTreino, dia: copia.sessao.dia, fim: copia.sessao.fim } }
    },
  }
}
