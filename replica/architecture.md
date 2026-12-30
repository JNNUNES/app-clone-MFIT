# Arquitetura

Base: `recon.md`, `features.csv` e o desenho em `docs/superpowers/specs/`. Data: 2026-12-27.

## Tecnologia

| camada | escolha | motivo |
| --- | --- | --- |
| web | React 19 + Vite, JavaScript | mesma base do IFApp; facilita levar as telas |
| estilo | CSS com as variáveis de `design/tokens.css` | uma só fonte de cores e medidas |
| banco, fase 2 | Postgres no Supabase | regra de acesso por linha, no próprio banco |
| login, fase 2 | Supabase Auth | integrado ao banco |
| arquivos, fase 3 | Supabase Storage privado | fotos e documentos |
| pagamentos, fase 4 | a decidir | precisa de Pix, boleto e cartão no Brasil |
| notificações, fase 5 | Web Push e tarefa agendada | funciona no app instalado pelo navegador |
| hospedagem | a decidir na etapa Abertura | nada é publicado sem autorização |

## Banco (fase 2)

A estrutura está em `supabase/migrations/`; a tabela de quem alcança o quê, na seção 7 do desenho da fase 2.

- **Ler:** o app consulta as tabelas, e o banco filtra as linhas pelo perfil de quem entrou.
- **Gravar:** só por funções do banco. Nenhuma tabela aceita gravação direta do app.
- **Administração não lê** versões, sessões, séries nem feedbacks.
- As séries ficam dentro da sessão, no formato que as telas usam. Não existe a tabela `series_feitas` prevista antes.
- `tests/permissoes.test.js` entra como cada perfil e chama o banco direto, sem passar pelo app.

## Funções de dados

As telas chamam só `src/dados.js`. Cada função chama o banco e traduz a recusa para uma mensagem que a pessoa entende.

## Pontos delicados

- **Treino em andamento:** gravado no aparelho a cada série e enviado em ordem. Repetir um envio não duplica nada. Recusa do banco mantém a cópia até a pessoa decidir.
- **Republicação durante o treino:** a sessão guarda a versão em que começou.
- **Duas abas abertas:** a rotina tem um número de revisão; gravar sobre uma versão antiga é recusado e o app oferece a mais nova.
- **Fuso:** o dia do treino é o do aparelho de quem treinou.
- **Dados do navegador:** guardam só a sessão de login e o treino por enviar. Apagá-los sem conexão perde o que faltava enviar.
- **Cobrança (fase 4):** avisos do provedor podem chegar repetidos e não podem gerar baixa em dobro.
- **LGPD (fase 3):** consentimento separado para saúde, exportação e exclusão.

## Ordem de construção

1. **Fatia principal:** T0, P2, P5, A1, A2, A3, P7. Prescrever, treinar, ler o feedback.
2. **Restante da fase 1:** P1, P3, P4, P6, P8, A4, G1, G2, G3.
3. **Fases 2 a 6**, cada uma com desenho próprio antes de começar.
