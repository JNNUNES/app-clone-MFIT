// Pessoas próprias para cada teste, no banco local. Nada aqui passa pelas telas nem por src/dados.js.
import { createClient } from '@supabase/supabase-js'
import { acesso } from '../scripts/banco.mjs'
import { semear, SENHA_TESTE } from '../scripts/semente.js'

export const { url, publica, emails, servico } = acesso()
export const novoCliente = () => createClient(url, publica, { auth: { persistSession: false, autoRefreshToken: false } })

export async function pessoas() {
  const sufixo = '.' + crypto.randomUUID().slice(0, 8)
  const ids = await semear(servico, sufixo)
  const email = (nome) => `${nome}${sufixo}@exemplo.test`
  return {
    ids, email, sufixo,
    async cliente(nome) {
      const c = novoCliente()
      const { error } = await c.auth.signInWithPassword({ email: email(nome), password: SENHA_TESTE })
      if (error) throw error
      return c
    },
    // Apaga só o que este teste criou, reconhecido pelo sufixo do e-mail.
    async remover() {
      const { data } = await servico.from('perfis').select('id, conta').like('email', `%${sufixo}%`)
      const meus = data.map((p) => p.id)
      await servico.from('rotinas').delete().in('personal_id', meus)
      await servico.from('perfis').delete().in('id', meus)
      await Promise.all(data.filter((p) => p.conta).map((p) => servico.auth.admin.deleteUser(p.conta)))
    },
  }
}

// Último e-mail recebido pela pessoa na caixa local; devolve o código do link da tela pedida.
export async function linkDoEmail(para, tela) {
  for (let i = 0; i < 40; i++) {
    const { messages } = await (await fetch(`${emails}/api/v1/search?query=${encodeURIComponent(`to:"${para}"`)}`)).json()
    for (const m of messages) {
      const { HTML } = await (await fetch(`${emails}/api/v1/message/${m.ID}`)).json()
      const achado = HTML.match(new RegExp(`#/${tela}/([\\w-]+)`))
      if (achado) return achado[1]
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error(`Nenhum e-mail de ${tela} para ${para}`)
}
