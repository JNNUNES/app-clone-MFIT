# Meu Treino (nome provisório)

App de treino com três perfis: personal, aluno e administração. Código, textos e exercícios próprios; sem relação com o MFIT Personal.

**Situação:** fase 2 (contas e banco), rodando só no próprio computador. Login, convites e permissões são reais, mas os dados são fictícios e nada está publicado. Não cadastre pessoas reais.

## Usar

Precisa de Node 22 ou mais novo e do Docker Desktop aberto. Na primeira vez, o Docker baixa as imagens do banco.

```
npm install
npm run banco
npm run dev
```

`npm run banco` liga o banco, aplica a estrutura e, se ele estiver vazio, cria as pessoas fictícias. Todas usam a senha `treino-de-teste`:

| Perfil | E-mail |
|---|---|
| Aluna | ana@exemplo.test |
| Personal | paula@exemplo.test |
| Administração | gestao@exemplo.test |

Os e-mails de convite e de senha não saem do computador: aparecem em http://127.0.0.1:54324.

- `npm run banco:parar` desliga o banco e guarda os dados.
- `npm run banco:zerar` **apaga tudo** no banco local e recria as pessoas fictícias.

## Testar

Com o banco ligado:

```
npm test
npx playwright install chromium
npm run e2e
```

Cada teste cria as próprias pessoas e as remove no fim.

## Onde está cada coisa

- `supabase/migrations/`: tabelas, permissões e ações do banco. É ele quem decide o que cada pessoa alcança
- `src/dados.js`: único acesso a dados
- `src/fila.js`: treino em andamento guardado no aparelho e enviado em ordem
- `src/regras.js`: regras de treino e datas
- `src/telas/`: telas de cada perfil
- `scripts/`: comandos do banco local e pessoas fictícias
- `docs/superpowers/specs/`: desenho e fases
- `replica/features.csv`: o que já existe e o que falta
