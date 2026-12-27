# Fase 1 (Treino): plano de implementação

> Execução: na própria sessão (superpowers:executing-plans), uma tarefa por vez.

**Objetivo:** app web em que o personal monta e publica o treino, o aluno executa e envia feedback, e a administração gerencia pessoas, com dados fictícios no navegador.

**Arquitetura:** regras puras em `src/regras.js`; todo acesso a dados em `src/dados.js` (funções assíncronas que conferem permissão); telas em React que só conversam com `dados.js`.

**Tecnologia:** React 19, Vite 8, JavaScript, `node --test`, Playwright.

**Desenho:** `docs/superpowers/specs/2026-12-27-app-completo-design.md` (seções 4 e 6), `replica/design/`.

## Restrições gerais

- Pacotes permitidos: `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `@playwright/test`.
- Cores e medidas só pelas variáveis de `replica/design/tokens.css`.
- Textos em português do Brasil, próprios. Nome do app em um só lugar: `NOME_APP`.
- Nenhum dado real; e-mails fictícios em `@exemplo.test`.
- Funciona a 320, 390 e 1440 px, por teclado, com rótulo em todo campo.

## Pontos de revisão

Cada linha tem um teste na tarefa indicada.

1. Dados do navegador corrompidos: o app abre e guarda o conteúdo antigo à parte (tarefa 2).
2. Carga com vírgula ("42,5") e texto inválido (tarefa 1).
3. Finalizar duas vezes não cria dois treinos nem troca o feedback (tarefa 2).
4. Rotina republicada, ou treino removido dela, com treino em andamento (tarefas 1 e 2).
5. Abrir pelo endereço uma ficha, rotina ou sessão de outra pessoa (tarefas 2 e 5).

## Arquivos

| arquivo | responsabilidade |
| --- | --- |
| `src/regras.js` | permissões, próximo treino, etapas, descanso, frequência, evolução, validação |
| `src/exercicios.js`, `src/semente.js` | catálogo e dados fictícios |
| `src/dados.js` | leitura e gravação, com permissão |
| `src/ui.jsx`, `src/estilo.css` | componentes e estilo |
| `src/App.jsx`, `src/main.jsx` | entrada, rotas e navegação |
| `src/telas/personal.jsx`, `editor.jsx`, `exercicios.jsx`, `aluno.jsx`, `admin.jsx` | telas |

## Tarefa 1: regras

Teste: `tests/regras.test.js`. Produz:

- `pode(vinculos, usuario, acao, alunoId) -> boolean`; ações `administrar`, `registrar`, `prescrever`, `verTreinos`, `editarAluno`
- `proximoTreino(treinos, ultimoTreinoId) -> treino | null`; id que não existe mais devolve o primeiro
- `etapas(itens) -> item[][]`; `normalizarBlocos(itens) -> itens`
- `descansoApos(etapa, series, itemId, numero) -> segundos`
- `lerNumero(texto) -> number | null | NaN`; vazio é `null`
- `repeticoesPadrao(alvo) -> number | null`
- `diaLocal`, `somarDias`, `diasEntre`, `inicioDaSemana`, `frequencia(sessoes, de, ate)`
- `evolucaoCarga(sessoes) -> [{ exercicioId, nome, pontos: [{ dia, carga, repeticoes }] }]`
- `validarRotina(rotina) -> string[]`

- [ ] Escrever os testes, ver falhar, implementar, ver passar.

## Tarefa 2: dados

Teste: `tests/dados.test.js`. Produz as funções listadas em `replica/architecture.md`, mais `descartarSessao` e `inicioAluno`. Erros esperados são `ErroApp`, com texto para o usuário.

- [ ] Testar: isolamento entre alunos e entre personais; administração sem acesso a treinos; versão imutável; modelo copiado; retomada; finalização repetida; troca de vínculo; personal desativado; e-mail repetido; dados corrompidos.
- [ ] Implementar e ver passar.

## Tarefa 3: ciclo principal

- [ ] Entrada, rotas, navegação e componentes.
- [ ] P2, P3, P5, A1, A2, A3, P7.
- [ ] Conferir no navegador a 390 px.

## Tarefa 4: demais telas

- [ ] P1, P4, P6, P8, A4, G1, G2, G3.

## Tarefa 5: verificação

- [ ] `tests/e2e/fluxos.spec.js`: os quatro fluxos, acesso indevido pelo endereço e recarga no meio do treino, em celular e computador.
- [ ] Sem erro no console e sem sobra lateral a 320 px.
- [ ] Atualizar `replica/features.csv`, `replica/build-log.md` e `README.md`.
