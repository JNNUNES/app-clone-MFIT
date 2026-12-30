import { entrar, expect, menu, sair, semSobra, test } from './base.js'
import { linkDoEmail } from '../apoio.js'
import { SENHA_TESTE } from '../../scripts/semente.js'

test('ciclo completo: convidar, prescrever, treinar, recarregar, finalizar e responder', async ({ page, p, esperados }) => {
  esperados.push(/status of 400/) // cadastro com e-mail inválido
  await entrar(page, p.email('paula'))
  await page.getByRole('link', { name: 'Aluno', exact: true }).click()
  await page.getByLabel('Nome', { exact: true }).fill('Fábio Teste')
  await page.getByLabel('E-mail', { exact: true }).fill('fabio')
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'e-mail válido' })).toBeVisible()
  await page.getByLabel('E-mail', { exact: true }).fill(p.email('fabio'))
  await page.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Fábio Teste' })).toBeVisible()
  await expect(page.getByText('Sem convite')).toBeVisible()
  await page.getByRole('button', { name: 'Copiar link de convite' }).click()
  const convite = new URL(await page.getByLabel('Link de convite').inputValue())
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(page.getByText(/Convite até/)).toBeVisible()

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
  await sair(page)
  await page.goto('/' + convite.hash)
  await page.getByLabel('Senha', { exact: true }).fill('curta')
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByRole('alert').filter({ hasText: '10 caracteres' })).toBeVisible()
  await page.getByLabel('Senha', { exact: true }).fill(SENHA_TESTE)
  await page.getByRole('button', { name: 'Criar conta' }).click()
  await expect(page.getByText(/Enviamos um link para/)).toBeVisible()
  await page.goto('/#/confirmar/' + await linkDoEmail(p.email('fabio'), 'confirmar'))
  await page.getByRole('button', { name: 'Confirmar e entrar' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Início' })).toBeVisible()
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
  await entrar(page, p.email('paula'))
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
  await entrar(page, p.email('fabio'))
  await expect(page.getByText('Vamos reduzir a carga.')).toBeVisible()
  await menu(page, 'Evolução')
  await page.getByText('Ver em tabela').click()
  await expect(page.getByRole('cell', { name: '55', exact: true })).toBeVisible()
})

test('modelo copiado para aluno', async ({ page, p }) => {
  await entrar(page, p.email('paula'))
  await menu(page, 'Treinos')
  await page.getByRole('button', { name: 'Copiar para aluno' }).click()
  await page.getByRole('button', { name: 'Caio Aluno' }).click()
  await expect(page.getByLabel('Nome da rotina')).toHaveValue('força A/B')
  await page.getByRole('button', { name: 'Publicar para o aluno' }).click()
  await entrar(page, p.email('caio'))
  await expect(page.getByRole('button', { name: 'Começar treino' })).toBeVisible()
})

test('arquivar e recuperar aluno', async ({ page, p }) => {
  await entrar(page, p.email('paula'))
  await page.goto(`/#/alunos/${p.ids['bruno']}`)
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

test('administração cadastra personal, distribui aluno e não vê treinos', async ({ page, p }) => {
  await entrar(page, p.email('gestao'))
  await menu(page, 'Pessoas')
  await page.getByRole('button', { name: 'Pessoa', exact: true }).click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Perfil').selectOption('personal')
  await form.getByLabel('Nome').fill('Nina Personal')
  await form.getByLabel('E-mail').fill(p.email('nina'))
  await form.getByRole('button', { name: 'Salvar' }).click()
  await page.getByLabel('Buscar por nome ou e-mail').fill(p.email('nina'))
  await expect(page.getByRole('heading', { name: 'Nina Personal' })).toBeVisible()
  await menu(page, 'Início')
  await page.getByRole('link', { name: 'Definir personal' }).click()
  await page.getByLabel('Buscar por nome ou e-mail').fill(p.sufixo)
  await expect(page.getByLabel(/^Personal de/)).toHaveCount(1) // a administração vê todos; aqui interessam os deste teste
  await page.getByLabel('Personal de Duda Aluna').selectOption(p.ids.otavio)
  await expect(page.getByText('Ninguém encontrado com esses filtros.')).toBeVisible()
  await entrar(page, p.email('otavio'))
  await menu(page, 'Alunos')
  await expect(page.getByRole('link', { name: /Duda Aluna/ })).toBeVisible()
})

test('endereço de outra pessoa ou de outro perfil não abre', async ({ page, p }) => {
  await entrar(page, p.email('ana'))
  for (const rota of [`treino/${p.ids['s-bruno-8']}`, `treino/${p.ids['s-bruno-8']}/fim`]) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByText('Você não tem acesso a esta informação, ou ela foi removida.')).toBeVisible()
  }
  for (const rota of [`alunos/${p.ids['bruno']}`, `rotina/${p.ids['r-ana']}`, 'pessoas', 'constructor']) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByRole('heading', { name: 'Página não encontrada' })).toBeVisible()
  }
  await entrar(page, p.email('otavio'))
  for (const rota of [`alunos/${p.ids['ana']}`, `rotina/${p.ids['r-ana']}`, `rotina/${p.ids['m-base']}`]) {
    await page.goto(`/#/${rota}`)
    await expect(page.getByText('Você não tem acesso a esta informação, ou ela foi removida.')).toBeVisible()
  }
})

test('teclado: abrir e fechar janela devolve o foco', async ({ page, p }) => {
  await entrar(page, p.email('paula'))
  await menu(page, 'Alunos')
  const botao = page.getByRole('button', { name: 'Aluno', exact: true })
  await botao.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(botao).toBeFocused()
})

test('sem sobra lateral, com nomes longos, a 320 px e no tamanho do projeto', async ({ page, p }) => {
  const largura = page.viewportSize().width
  await entrar(page, p.email('paula'))
  await page.goto('/#/alunos/novo')
  await page.getByLabel('Nome', { exact: true }).fill('Maximiliana'.repeat(7))
  await page.getByLabel('E-mail', { exact: true }).fill(p.email('nome-muito-comprido-para-testar-quebra'))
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
  await conferir(['', 'alunos', `alunos/${p.ids['ana']}`, 'treinos', `rotina/${p.ids['r-ana']}`, 'exercicios', 'feedbacks', 'frequencia', 'mais', 'conta'])
  await entrar(page, p.email('ana'))
  await page.getByRole('button', { name: 'Começar treino' }).click()
  await expect(page.getByText(/Etapa 1 de/)).toBeVisible()
  const treino = page.url().split('#/')[1]
  await conferir(['', 'evolucao', 'conta', treino, `${treino}/fim`])
  await entrar(page, p.email('gestao'))
  await conferir(['', 'pessoas', 'pessoas/sem-personal', 'catalogo'])
  await sair(page)
  await conferir(['', 'esqueci', 'convite/x', 'confirmar/x', 'nova-senha/x'])
})

test('botão de publicar fica visível acima do menu, sem rolar', async ({ page, p }) => {
  await entrar(page, p.email('paula'))
  await page.goto(`/#/rotina/${p.ids['r-ana']}`)
  const botao = page.getByRole('button', { name: 'Publicar nova versão' })
  await expect(botao).toBeVisible()
  const livre = await botao.evaluate((b) => { const r = b.getBoundingClientRect(); return [r.top + 4, r.bottom - 4].every((y) => b.contains(document.elementFromPoint(r.left + r.width / 2, y))) })
  expect(livre).toBe(true)
})

test('erro ao salvar exercício aparece dentro da janela', async ({ page, p, esperados }) => {
  esperados.push(/status of 400/)
  await entrar(page, p.email('paula'))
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
