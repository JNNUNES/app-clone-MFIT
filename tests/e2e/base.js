import { expect, test as base } from '@playwright/test'
import { pessoas } from '../apoio.js'
import { SENHA_TESTE } from '../../scripts/semente.js'

export { expect }
// Cada teste cria as próprias pessoas no banco local e as remove no fim.
export const test = base.extend({
  p: async ({}, usar) => { const p = await pessoas(); await usar(p); await p.remover() },
  // Falhas de rede e recusas aparecem no console do navegador; só passa o que o teste declarar em "esperados".
  esperados: async ({}, usar) => { await usar([]) },
  semErros: [async ({ page, esperados }, usar) => {
    const erros = []
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
    page.on('pageerror', (e) => erros.push(e.message))
    await usar()
    expect(erros.filter((e) => !esperados.some((r) => r.test(e)))).toEqual([])
  }, { auto: true }],
})

export const preencherLogin = async (page, email, senha = SENHA_TESTE) => {
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha', { exact: true }).fill(senha)
  await page.getByRole('button', { name: 'Entrar' }).click()
}
export const sair = async (page) => {
  await page.goto('/#/conta')
  await page.getByRole('button', { name: 'Sair', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Entrar' })).toBeVisible()
}
export const entrar = async (page, email) => {
  await page.goto('/#/')
  await expect(page.getByRole('heading', { level: 1, name: /^(Entrar|Início)$/ })).toBeVisible()
  if (await page.getByRole('heading', { level: 1, name: 'Início' }).isVisible()) await sair(page)
  await preencherLogin(page, email)
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible()
}
export const menu = (page, nome) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: nome }).click()
export const semSobra = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
