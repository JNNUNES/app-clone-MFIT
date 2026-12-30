import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 40000,
  expect: { timeout: 6000 },
  reporter: 'line',
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure', locale: 'pt-BR' },
  projects: [
    { name: 'celular', use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'computador', use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: 'npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false },
})
