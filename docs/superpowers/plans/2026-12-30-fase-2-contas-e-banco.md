# Fase 2: contas e banco. Plano de execução

> **Para quem executa:** SUB-SKILL: superpowers:executing-plans. Execução escolhida: nativa, nesta sessão. Passos com caixa (`- [x]`).

**Objetivo:** trocar a entrada de demonstração por contas com senha e levar os dados para um Postgres local que aplica as permissões.

**Arquitetura:** o navegador só **lê** tabelas, filtradas por regra de linha (RLS), e só **escreve** por funções do banco, que conferem quem chama. `src/dados.js` mantém os nomes das funções. O treino em andamento passa por `src/fila.js`, que grava no aparelho e envia em ordem.

**Tecnologia:** React 19, Vite 8, `@supabase/supabase-js` 2.121, `supabase` CLI 3.8, Postgres 17 em Docker, `node --test`, Playwright.

**Desenho:** [2026-12-30-fase-2-contas-e-banco-design.md](../specs/2026-12-30-fase-2-contas-e-banco-design.md)

## Restrições gerais

- Só o próprio computador: `scripts/banco.mjs` recusa endereço que não seja `127.0.0.1` ou `localhost`.
- A chave de serviço nunca é gravada em arquivo; scripts e testes a leem de `supabase status` na hora.
- Senha com 10 caracteres ou mais. Convite de uso único, válido por 7 dias; o banco guarda só o SHA-256.
- Pessoas só com e-mail `@exemplo.test`.
- Toda função do banco: `security definer`, `set search_path = ''`, sem execução para `anon`, salvo `ver_convite`.
- Erro para o usuário: `raise exception` com código `P0001`; conflito de edição: `MT409`.
- Sem commit nem envio até o dono pedir.

## Foco de revisão

1. Resposta perdida: o banco gravou, a rede caiu antes da resposta. Reenviar não pode duplicar nem falhar. (tarefa 4)
2. Digitar rápido no editor com rede lenta: salvamentos fora de ordem não podem apagar texto. (tarefa 3)
3. Exercício próprio de um personal citado no rascunho de outro: as instruções não podem vazar ao publicar. (tarefa 1)
4. Pessoa desativada com o app aberto: não pode ver "você não tem alunos" como se fosse verdade; o app sai e explica. (tarefa 3)
5. Começar outro treino com o anterior ainda por enviar: não pode reabrir nem perder o anterior. (tarefa 4)

---

### Tarefa 1: tabelas, regras de leitura e funções de treino

**Arquivos:** criar `supabase/migrations/20261230000001_estrutura.sql`, `..02_acoes.sql`, `scripts/banco.mjs`, `scripts/semente.js` (de `src/`), `scripts/exercicios.js` (de `src/`), `tests/apoio.js`, `tests/permissoes.test.js`.

**Produz:**
- Leitura: `perfis, convites, vinculos, exercicios, favoritos, rotinas, versoes, sessoes`.
- `resumo_alunos(p_de date, p_ate date)`, executada com as permissões de quem chama.
- `salvar_pessoa(p_id, p_nome, p_email, p_papel, p_personal)`, `definir_ativo(p_id, p_ativo)`, `trocar_vinculo(p_aluno, p_personal)`
- `salvar_rotina(p_id, p_revisao, p_aluno, p_nome, p_treinos)`, `publicar_rotina(p_id, p_revisao)`, `excluir_modelo(p_id)`
- `salvar_exercicio(p_id, p_nome, p_grupo, p_equipamento, p_instrucoes)`, `arquivar_exercicio(p_id)`, `favoritar(p_exercicio, p_sim)`
- `iniciar_sessao(p_treino, p_dia)`, `registrar_serie(p_sessao, p_item, p_numero, p_carga, p_repeticoes, p_feita)`, `finalizar_sessao(p_sessao, p_esforco, p_comentario, p_fim)`, `descartar_sessao(p_sessao)`, `responder_feedback(p_sessao, p_texto)`
- `tests/apoio.js`: `semear(sufixo) -> { ids, email(nome), remover() }`, `clienteDe(email)`, `servico`.

A versão vigente do aluno é a **última publicada**, porque só publicar muda o que está arquivado. Assim o aluno não precisa ler `rotinas`.

- [x] Testes de `permissoes.test.js`, chamando o banco direto como cada perfil e sem login: uma asserção de leitura por célula da tabela da seção 7; escrita direta em todas as tabelas negada para todos; versão imutável; cada função negada para o perfil errado; instruções de exercício alheio não vazam.
- [x] Rodar e ver falhar; escrever o SQL; rodar e ver passar.

### Tarefa 2: convites, contas e cancelamento

**Arquivos:** criar `supabase/migrations/20261230000003_contas.sql`, `tests/contas.test.js`.

**Produz:** `gerar_convite(p_perfil) -> { codigo, validade }`; `ver_convite(p_codigo) -> { situacao: 'valido'|'vencido'|'usado'|'invalido', nome, email }`; `cancelar_cadastro()`; `privado.exigir_convite(event)`; gatilho em `auth.users` que liga a conta ao cadastro.

- [x] Testes: criar conta sem convite, com código errado, vencido, usado, de outro e-mail e de cadastro inativo é recusado no serviço de login; o caminho certo ativa após a confirmação lida na caixa local; convite novo cancela o antigo; personal não convida aluno alheio; ninguém convida administração; cancelar exige senha recente e deixa exatamente o que a seção 4 promete, por perfil; a última administração não cancela.
- [x] Falhar, implementar, passar.

### Tarefa 3: app sobre o banco

**Arquivos:** reescrever `src/dados.js`; ajustar `src/telas/{editor,personal,aluno,admin}.jsx`; adaptar `tests/dados.test.js`.

**Produz:** as funções atuais com os mesmos nomes, mais `ErroConexao`, `ErroConflito`, `entrar(email, senha)`, `verConvite`, `criarConta`, `confirmarEmail`, `pedirNovaSenha`, `trocarSenha`, `gerarConvite`, `cancelarCadastro`, `aoMudarConta`. `listarFeedbacks` recebe `limite`. Some `usuariosDemo`; `evolucao` passa a ser calculada na tela a partir de `historico`.

- [x] Adaptar os testes da fase 1 a pessoas criadas por teste. Os de armazenamento corrompido saem, porque o armazenamento saiu.
- [x] Novo: rascunho com `revisao` antiga é recusado com `ErroConflito`; pessoa desativada recebe erro de acesso em lista vazia.
- [x] Editor: um salvamento por vez, sempre com o texto mais novo; publicar espera o salvamento.

### Tarefa 4: treino sem conexão

**Arquivos:** criar `src/fila.js`, `tests/fila.test.js`.

**Produz:** `criarFila({ chave, armazem, enviar, aoMudar })` com `abrir(sessao)`, `atual()`, `serie(itemId, numero, valores)`, `finalizar(dados)`, `enviarTudo()`, `apagar()`, `estado() -> { pendentes, semConexao, recusa, sessao }`.

- [x] Testes com envio falso: ordem mantida; sem conexão guarda e retoma; resposta perdida e reenvio; recusa mantém a cópia; mudar a mesma série durante o envio manda o valor novo; terminar limpa a cópia; outra pessoa não vê a fila.
- [x] Falhar, implementar, passar.

### Tarefa 5: telas de conta

**Arquivos:** criar `src/telas/conta.jsx`; alterar `src/App.jsx`, `src/ui.jsx`, `src/estilo.css`, telas de pessoas e de treino.

- [x] C1 a C5, situação da conta e link de convite em P3 e G2, avisos de conexão em A1, A2, A3 e de conflito em P5.

### Tarefa 6: ponta a ponta

**Arquivos:** `tests/e2e/fluxos.spec.js`, `tests/e2e/contas.spec.js`, `playwright.config.js`.

- [x] Os 9 cenários da fase 1 com login. Novos: convite até entrar; recuperar senha; cancelar cadastro; queda de conexão no treino; pessoa desativada com o app aberto; rotina mudada em outra aba.
- [x] Capturas das telas novas em 390 e 1440 px, revisadas uma a uma.

### Tarefa 7: registros

- [x] `README.md`, `replica/{architecture.md,features.csv,build-log.md}`, busca por segredos no repositório e em `dist/`.
