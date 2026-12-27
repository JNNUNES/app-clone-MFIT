# Meu Treino (nome provisório)

App de treino com três perfis: personal, aluno e administração. Código, textos e exercícios próprios; sem relação com o MFIT Personal.

**Situação:** fase 1 (treino), uma demonstração. Os dados são fictícios e ficam só no navegador, sem senha e sem servidor. Não cadastre pessoas reais.

## Usar

```
npm install
npm run dev
```

## Testar

```
npm test
npx playwright install chromium
npm run e2e
```

## Onde está cada coisa

- `src/regras.js`: regras de treino, permissões e datas
- `src/dados.js`: único acesso a dados; na fase 2 passa a usar o banco
- `src/telas/`: telas de cada perfil
- `docs/superpowers/specs/`: desenho e fases
- `replica/features.csv`: o que já existe e o que falta
