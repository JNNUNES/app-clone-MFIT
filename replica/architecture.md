# Arquitetura

Base: `recon.md`, `features.csv` e o desenho em `docs/superpowers/specs/`. Data: 2026-12-27.

## Tecnologia

| camada | escolha | motivo |
| --- | --- | --- |
| web | React 19 + Vite, JavaScript | mesma base do IFApp; facilita levar as telas |
| estilo | CSS com as variáveis de `design/tokens.css` | uma só fonte de cores e medidas |
| dados, fase 1 | armazenamento do navegador, atrás de um módulo único | testar as telas sem conta nem custo |
| banco, fase 2 | Postgres no Supabase | regra de acesso por linha, no próprio banco |
| login, fase 2 | Supabase Auth | integrado ao banco |
| arquivos, fase 3 | Supabase Storage privado | fotos e documentos |
| pagamentos, fase 4 | a decidir | precisa de Pix, boleto e cartão no Brasil |
| notificações, fase 5 | Web Push e tarefa agendada | funciona no app instalado pelo navegador |
| hospedagem | a decidir na fase 2 | nada é publicado sem autorização |

## Banco (fase 2)

O SQL será escrito e testado no começo da fase 2, contra um banco local. Escrever agora, sem poder testar, daria uma falsa garantia. Tabelas previstas, seguindo a seção "Dados" do desenho:

| tabela | dono | quem lê | garantia no banco |
| --- | --- | --- | --- |
| perfis | usuário | o próprio, o personal vinculado, administração | papel não pode ser alterado pelo próprio usuário |
| vinculos | administração | os dois lados, administração | um vínculo ativo por aluno (índice único parcial) |
| exercicios | administração ou personal | todos os gerais; os próprios só o autor e os alunos dele | |
| favoritos | personal | o próprio | par único |
| rotinas | personal | o personal; o aluno só a publicada | uma rotina ativa por aluno |
| versoes | personal | igual à rotina | número único por rotina; sem alteração nem exclusão |
| sessoes | aluno | o aluno e o personal vinculado | esforço de 1 a 5; id gerado no aparelho |
| series_feitas | aluno | igual à sessão | única por sessão, item e número |

- Administração **não lê** sessões, séries, feedbacks nem dados de saúde.
- Toda tabela com regra de acesso por linha, e teste para cada regra.
- Horários em UTC; dinheiro em centavos inteiros.

## Funções de dados

As telas chamam só estas funções. Na fase 1 leem o navegador; na fase 2, o Supabase. Todas são assíncronas e verificam a permissão.

| função | quem | entrada | fluxo |
| --- | --- | --- | --- |
| `listarAlunos`, `salvarAluno`, `arquivarAluno` | personal | filtro; dados; id | F01 |
| `listarRotinas`, `salvarRascunho`, `copiarRotina` | personal | aluno ou modelo | F01 |
| `publicarRotina` | personal | id | F01, F03 |
| `listarExercicios`, `salvarExercicio`, `favoritar` | personal, administração | filtro; dados | F01 |
| `proximoTreino` | aluno | | F02 |
| `iniciarSessao`, `registrarSerie`, `finalizarSessao` | aluno | série; esforço e comentário | F02 |
| `listarFeedbacks`, `responderFeedback` | personal | sessão, texto | F03 |
| `frequencia`, `evolucaoCarga` | aluno, personal | aluno, período; exercício | F03 |
| `listarPessoas`, `salvarPessoa`, `trocarVinculo` | administração | dados; aluno e personal | F04 |

## Pontos delicados

- **Treino em andamento:** salvo a cada série. Finalizar duas vezes não cria dois registros.
- **Republicação durante o treino:** a sessão guarda a versão em que começou.
- **Duas abas abertas:** na fase 1, vale a última gravação. Limite conhecido, resolvido no banco.
- **Fuso:** o dia do treino é o do aparelho de quem treinou.
- **Dados do navegador:** o usuário pode apagá-los, e o app precisa abrir mesmo com dados inválidos.
- **Cobrança (fase 4):** avisos do provedor podem chegar repetidos e não podem gerar baixa em dobro.
- **LGPD (fase 3):** consentimento separado para saúde, exportação e exclusão.

## Ordem de construção

1. **Fatia principal:** T0, P2, P5, A1, A2, A3, P7. Prescrever, treinar, ler o feedback.
2. **Restante da fase 1:** P1, P3, P4, P6, P8, A4, G1, G2, G3.
3. **Fases 2 a 6**, cada uma com desenho próprio antes de começar.
