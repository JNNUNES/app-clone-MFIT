// Banco local: node scripts/banco.mjs ligar | parar | zerar
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { semear, SENHA_TESTE } from './semente.js'

const supabase = (args, saida = 'inherit') => execFileSync(process.execPath, ['node_modules/supabase/dist/supabase.js', ...args], { stdio: ['ignore', saida, saida === 'pipe' ? 'pipe' : 'inherit'], encoding: 'utf8' })

export function exigirLocal(url) {
  if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) throw new Error('Este comando só funciona com o banco deste computador.')
  return url
}

// A chave de serviço passa por cima de todas as regras: fica só na memória, nunca em arquivo.
export function acesso() {
  const s = JSON.parse(supabase(['status', '-o', 'json'], 'pipe'))
  const url = exigirLocal(s.API_URL)
  return { url, publica: s.PUBLISHABLE_KEY, emails: s.MAILPIT_URL ?? s.INBUCKET_URL, servico: createClient(url, s.SECRET_KEY ?? s.SERVICE_ROLE_KEY, { auth: { persistSession: false } }) }
}

async function preparar() {
  const { url, publica, emails, servico } = acesso()
  writeFileSync('.env.local', `VITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${publica}\n`)
  const { count, error } = await servico.from('perfis').select('id', { count: 'exact', head: true })
  if (error) throw new Error(error.message)
  if (!count) await semear(servico)
  console.log(`\nBanco pronto. Entre com ana@exemplo.test, paula@exemplo.test ou gestao@exemplo.test e a senha ${SENHA_TESTE}.\nE-mails de teste: ${emails}`)
}

const COMANDOS = {
  ligar: async () => { supabase(['start']); supabase(['migration', 'up', '--local']); await preparar() },
  parar: () => supabase(['stop']),
  zerar: async () => { supabase(['db', 'reset', '--local']); await preparar() },
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const comando = COMANDOS[process.argv[2]]
  if (!comando) throw new Error('Use: ligar, parar ou zerar.')
  await comando()
}
