import { expect, test } from '@playwright/test'

const entrar = async (page, nome) => {
  await page.goto('/#/')
  const trocar = page.getByRole('button', { name: 'Trocar de usuário' })
  if (await page.getByRole('navigation', { name: 'Principal' }).isVisible().catch(() => false)) {
    await page.goto(await page.getByRole('link', { name: 'Mais' }).isVisible() ? '/#/mais' : '/#/conta')
    await trocar.click()
  }
  await page.getByRole('button', { name: nome }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible()
}
const menu = (page, nome) => page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: nome }).click()
const semSobra = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

let erros
test.beforeEach(({ page }) => {
  erros = []
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  page.on('pageerror', (e) => erros.push(e.message))
})
test.afterEach(() => { expect(erros).toEqual([]) })

test('ciclo completo: prescrever, treinar, recarregar, finalizar e responder', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await page.getByRole('link', { name: 'Aluno', exact: true }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Fábio Teste')
  await page.getByLabel('E-mail', { exact: true }).fill('fabio')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'e-mail válido' })).toBeVisible()
  await page.getByLabel('E-mail', { exact: true }).fill('fabio@exemplo.test')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fábio Teste' })).toBeVisible()

  // Prescreve do zero, com um exercício simples e dois combinados.
  await page.getByRole('button', { name: 'Rotina', exact: true }).click()
  await page.getByRole('button', { name: 'Começar do zero' }).click()
  await page.getByRole('button', { name: 'Publicar para o aluno' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'adicione pelo menos um exercício' })).toBeVisible()
  for (const nome of ['Leg press', 'Elevação lateral', 'Tríceps na corda']) {
    await page.getByRole('button', { name: 'Adicionar exercício' }).click()
    await page.getByLabel('Buscar exercício').fill(nome)
    await page.getByRole('button', { name: `Adicionar ${nome}`, exact: true }).click()
    await expect(page.getByRole('heading', { name: nome, exact: true })).toBeVisible()
  }
  await page.getByLabel('Carga da série 1 de Leg press').fill('52,5')
  await page.getByLabel('Repetições da série 2 de Leg press').fill('8-12')
  await page.getByRole('button', { name: 'Remover série 3 de Leg press' }).click()
  for (const nome of ['Elevação lateral', 'Tríceps na corda']) for (const n of [3, 2]) await page.getByRole('button', { name: `Remover série ${n} de ${nome}` }).click()
  await page.getByRole('button', { name: 'Combinar com o próximo' }).nth(1).click()
  await expect(page.getByText('Combinado, feito em rodadas')).toHaveCount(2)
  await page.getByRole('button', { name: 'Publicar para o aluno' }).click()
  await expect(page.getByText('✓Publicada')).toBeVisible()

  // Aluno treina.
  await entrar(page, 'Fábio Teste')
  await page.getByRole('button', { name: 'Começar treino' }).click()
  await expect(page.getByLabel('Carga da série 1 de Leg press')).toHaveValue('52,5')
  await page.getByRole('button', { name: 'Série 1 de Leg press feita' }).click()
  await expect(page.getByRole('region', { name: 'Descanso' })).toBeVisible()
  await page.getByRole('button', { name: 'Pular' }).click()
  await page.getByRole('button', { name: 'Série 2 de Leg press feita' }).click()
  await expect(page.getByText('Informe quantas repetições')).toBeVisible()
  await page.getByLabel('Carga da série 2 de Leg press').fill('abc')
  await expect(page.getByText('× Inválido')).toBeVisible()
  await page.getByLabel('Carga da série 2 de Leg press').fill('55')
  await page.getByLabel('Repetições da série 2 de Leg press').fill('9')
  await page.getByRole('button', { name: 'Série 2 de Leg press feita' }).click()

  // Recarregar não perde séries e volta à etapa pendente.
  await page.reload()
  await expect(page.getByText('Etapa 2 de 2')).toBeVisible()
  await page.getByRole('button', { name: 'Anterior' }).click()
  await expect(page.getByLabel('Carga da série 2 de Leg press')).toHaveValue('55')
  await expect(page.getByRole('button', { name: 'Série 2 de Leg press feita' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Próximo' }).click()
  await page.getByRole('button', { name: 'Série 1 de Elevação lateral feita' }).click()
  await expect(page.getByRole('region', { name: 'Descanso' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Finalizar' }).click()
  await expect(page.getByText('1 série não foi marcada')).toBeVisible()
  await page.getByRole('button', { name: 'Enviar e finalizar' }).click()
  await expect(page.getByText('Escolha o esforço para finalizar')).toBeVisible()
  await page.getByLabel('4 · Intenso').check()
  await page.getByLabel('Comentário para o personal').fill('Joelho incomodou.')
  await page.getByRole('button', { name: 'Enviar e finalizar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Evolução' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Leg press/ })).toBeVisible()

  // Personal responde e ajusta; o aluno recebe.
  await entrar(page, 'Paula Personal')
  await menu(page, 'Feedbacks')
  await expect(page.getByText('Joelho incomodou.')).toBeVisible()
  await page.getByLabel('Responder a Fábio Teste').fill('Vamos reduzir a carga.')
  await page.getByRole('listitem').filter({ hasText: 'Joelho incomodou.' }).getByRole('button', { name: 'Enviar resposta' }).click()
  await expect(page.getByText('Joelho incomodou.')).toHaveCount(0)
  await menu(page, 'Alunos')
  await page.getByRole('link', { name: /Fábio Teste/ }).click()
  await page.getByRole('link', { name: /Abrir/ }).click()
  await page.getByLabel('Carga da série 1 de Leg press').fill('40')
  await expect(page.getByText('Falta publicar')).toBeVisible()
  await page.getByRole('button', { name: 'Publicar nova versão' }).click()
  await entrar(page, 'Fábio Teste')
  await expect(page.getByText('Vamos reduzir a carga.')).toBeVisible()
  await menu(page, 'Evolução')
  await page.getByText('Ver em tabela').click()
  await expect(page.getByRole('cell', { name: '55', exact: true })).toBeVisible()
})

test('modelo copiado para aluno', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await menu(page, 'Treinos')
  await page.getByRole('button', { name: 'Copiar para aluno' }).click()
  await page.getByRole('button', { name: 'Caio Aluno' }).click()
  await expect(page.getByLabel('Nome da rotina')).toHaveValue('força A/B')
  await page.getByRole('button', { name: 'Publicar para o aluno' }).click()
  await entrar(page, 'Caio Aluno')
  await expect(page.getByRole('button', { name: 'Começar treino' })).toBeVisible()
})

test('arquivar e recuperar aluno', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await page.goto('/#/alunos/bruno')
  await page.getByRole('button', { name: 'Arquivar' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Arquivar' }).click()
  await expect(page.getByRole('button', { name: 'Recuperar aluno' })).toBeVisible()
  await menu(page, 'Alunos')
  await expect(page.getByRole('link', { name: /Bruno Aluno/ })).toHaveCount(0)
  await page.getByLabel('Mostrar arquivados').check()
  await page.getByRole('link', { name: /Bruno Aluno/ }).click()
  await page.getByRole('button', { name: 'Recuperar aluno' }).click()
  await expect(page.getByRole('button', { name: 'Arquivar' })).toBeVisible()
})

test('administração cadastra personal, distribui aluno e não vê treinos', async ({ page }) => {
  await entrar(page, 'Gestão Exemplo')
  await menu(page, 'Pessoas')
  await page.getByRole('button', { name: 'Pessoa', exact: true }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Perfil').selectOption('personal')
  await form.getByLabel('Nome').fill('Nina Personal')
  await form.getByLabel('E-mail').fill('nina@exemplo.test')
  await form.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { name: 'Nina Personal' })).toBeVisible()
  await menu(page, 'Início')
  await page.getByRole('link', { name: 'Definir personal' }).click()
  await page.getByLabel('Personal de Duda Aluna').selectOption({ label: 'Nina Personal' })
  await expect(page.getByText('Todos os alunos ativos têm personal.')).toBeVisible()
  await entrar(page, 'Nina Personal')
  await menu(page, 'Alunos')
  await expect(page.getByRole('link', { name: /Duda Aluna/ })).toBeVisible()
})

test('endereço de outra pessoa ou de outro perfil não abre', async ({ page }) => {
  await entrar(page, 'Ana Aluna')
  for (const rota of ['treino/s-bruno-8', 'treino/s-bruno-8/fim']) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByText('Você não tem acesso a esta informação.')).toBeVisible()
  }
  for (const rota of ['alunos/bruno', 'rotina/r-ana', 'pessoas', 'constructor']) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  }
  await entrar(page, 'Otávio Personal')
  for (const rota of ['alunos/ana', 'rotina/r-ana', 'rotina/m-base']) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByText('Você não tem acesso a esta informação.')).toBeVisible()
  }
})

test('teclado: abrir e fechar janela devolve o foco', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await menu(page, 'Alunos')
  const botao = page.getByRole('button', { name: 'Aluno', exact: true })
  await botao.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(botao).toBeFocused()
})

test('sem sobra lateral, com nomes longos, a 320 px e no tamanho do projeto', async ({ page }) => {
  const largura = page.viewportSize().width
  await entrar(page, 'Paula Personal')
  await page.goto('/#/alunos/novo')
  await page.getByLabel('Nome', { exact: true }).fill('Maximiliana'.repeat(7))
  await page.getByLabel('E-mail', { exact: true }).fill('nome-muito-comprido-para-testar-quebra@exemplo.test')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Maximiliana/ })).toBeVisible()
  const conferir = async (rotas) => {
    for (const w of [320, largura]) {
      await page.setViewportSize({ width: w, height: 800 })
      for (const rota of rotas) {
        await page.goto(`/#/${rota}`)
        await expect(page.locator('h1')).toBeVisible()
        await expect(page.getByText('Carregando…')).toHaveCount(0)
        expect(await semSobra(page), `${rota} a ${w}px`).toBeLessThanOrEqual(0)
      }
    }
  }
  await conferir(['', 'alunos', 'alunos/ana', 'treinos', 'rotina/r-ana', 'exercicios', 'feedbacks', 'frequencia', 'mais'])
  await entrar(page, 'Ana Aluna')
  await page.getByRole('button', { name: 'Começar treino' }).click()
  await expect(page.getByText(/Etapa 1 de/)).toBeVisible()
  const treino = page.url().split('#/')[1]
  await conferir(['', 'evolucao', 'conta', treino, `${treino}/fim`])
  await entrar(page, 'Gestão Exemplo')
  await conferir(['', 'pessoas', 'pessoas/sem-personal', 'catalogo'])
})

test('botão de publicar fica visível acima do menu, sem rolar', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await page.goto('/#/rotina/r-ana')
  const botao = page.getByRole('button', { name: 'Publicar nova versão' })
  await expect(botao).toBeVisible()
  const livre = await botao.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.top + 4, r.bottom - 4].every((y) => b.contains(document.elementFromPoint(r.left + r.width / 2, y))) })
  expect(livre).toBe(true)
})

test('erro ao salvar exercício aparece dentro da janela', async ({ page }) => {
  await entrar(page, 'Paula Personal')
  await page.goto('/#/exercicios')
  await page.getByRole('button', { name: 'Exercício', exact: true }).click()
  const janela = page.getByRole('dialog')
  await janela.getByLabel('Nome').fill('   ')
  await janela.getByLabel('Grupo muscular').selectOption({ index: 1 })
  await janela.getByLabel('Equipamento').selectOption({ index: 1 })
  await janela.getByRole('button', { name: 'Salvar' }).click()
  await expect(janela.getByRole('alert')).toContainText('Informe um nome')
  await janela.getByLabel('Nome').fill('Remada curvada com toalha')
  await janela.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { name: 'Remada curvada com toalha' })).toBeVisible()
})
