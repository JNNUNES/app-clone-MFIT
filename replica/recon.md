# Mapa de reconhecimento: MFIT Personal (web e celular)

Escopo: app completo (aluno, personal, administração e gestão), em seis fases
Para: produto próprio, a ser levado depois ao IFApp
Data: 2026-12-27

Detalhe da fase 1, regras e decisões: `docs/superpowers/specs/2026-12-27-app-completo-design.md`.

## Fontes

| # | fonte | URL | uso |
| --- | --- | --- | --- |
| 1 | funções do app | https://ajuda.mfitpersonal.com.br/ajuda/professor/quais-funcoes-o-app-da-mfit-oferece/ | lista geral |
| 2 | central de ajuda, professor (93 artigos) | https://ajuda.mfitpersonal.com.br/ajuda/categoria/professor/ | áreas e nomes das funções |
| 3 | central de ajuda, aluno (23 artigos) | https://ajuda.mfitpersonal.com.br/ajuda/categoria/aluno/ | área do aluno |
| 4 | gestão financeira | https://www.mfitpersonal.com.br/pages/gestao-financeira.html | cobrança, carteira, página de vendas |
| 5 | termos de uso | https://termosdeuso.mfitpersonal.com.br/ | limites e serviços de IA |

Das fontes 2 e 3 foram lidos a lista de artigos e 13 artigos, não todos.

**Termos:** não há cláusula expressa contra engenharia reversa ou produto concorrente, mas a empresa pode encerrar contas a seu critério (itens 15.2 e 15.3). Este mapa usa só páginas públicas. **Nenhuma tela interna foi observada**, então as telas abaixo são propostas e não há capturas em `replica/screens/`.

## Ciclo principal

O personal monta e publica o treino, o aluno executa e envia feedback, o personal acompanha e ajusta.

## Telas

| ID | tela | perfil | finalidade | estados | fase |
| --- | --- | --- | --- | --- | --- |
| T0 | Entrada | todos | acesso (fase 1: escolher usuário fictício) | erro | 1 |
| P1 | Início | personal | números do dia e atalhos | sem alunos | 1 |
| P2 | Alunos | personal | buscar, adicionar, arquivar, recuperar | vazio, sem resultado | 1 |
| P3 | Ficha do aluno | personal | rotina, frequência, cargas, feedbacks | sem rotina, sem treinos | 1 |
| P4 | Biblioteca de treinos | personal | modelos reutilizáveis | vazio | 1 |
| P5 | Editor de rotina | personal | treinos, exercícios, séries, publicar | rascunho, publicado | 1 |
| P6 | Exercícios | personal | buscar, filtrar, favoritar, criar | sem resultado | 1 |
| P7 | Feedbacks | personal | ler e responder | vazio | 1 |
| P8 | Frequência | personal | treinos por período | sem dados | 1 |
| A1 | Início | aluno | próximo treino e semana | sem rotina | 1 |
| A2 | Treino | aluno | registrar séries, descanso | em andamento, retomado | 1 |
| A3 | Finalizar | aluno | resumo e feedback obrigatório | séries pendentes | 1 |
| A4 | Evolução | aluno | histórico e cargas | vazio | 1 |
| G1 | Início | administração | indicadores de cadastro | | 1 |
| G2 | Pessoas | administração | personais, alunos e vínculos | vazio | 1 |
| G3 | Catálogo | administração | exercícios gerais | sem resultado | 1 |
| T1 | Entrar, recuperar senha, perfil | todos | conta real | erro, link vencido | 2 |
| T2 | Cadastro por link | aluno | preencher os próprios dados | link inválido | 2 |
| P9 | Questionários de anamnese | personal | escolher, criar, enviar | vazio | 3 |
| P10 | Avaliações do aluno | personal | física, neuromotora, postural | vazio | 3 |
| A5 | Responder anamnese ou avaliação | aluno | preencher online | incompleto, enviado | 3 |
| A6 | Minhas avaliações | aluno | ver resultados | vazio | 3 |
| P11 | Planos de pagamento | personal | valor, período, recorrência | vazio | 4 |
| P12 | Faturas | personal | em aberto, pagas, atrasadas | vazio | 4 |
| P13 | Despesas e resumo financeiro | personal | gastos e saldo | vazio | 4 |
| A7 | Meus pagamentos | aluno | ver e pagar faturas | em dia, atrasado, bloqueado | 4 |
| P14 | Retenção | personal | engajamento, gráficos, resumo do mês | sem dados | 5 |
| P15 | Notificações | personal | na hora, agendada, recorrente | vazio | 5 |
| P16 | Agenda | personal | aulas do dia e da semana | vazio | 5 |
| P17 | Documentos do aluno | personal, aluno | PDF e JPEG | vazio, arquivo recusado | 5 |
| P18 | Página de vendas | personal | montar a página pública | rascunho, no ar | 6 |
| V1 | Página pública de vendas | visitante | ver planos e contratar | plano indisponível | 6 |
| P19 | Desafios em grupo | personal | criar, inativar, ver inscritos | vazio | 6 |
| V2 | Inscrição no desafio | visitante | entrar pelo link | encerrado | 6 |

## Fluxos

```
F01 Personal prescreve:         P2 -> P3 -> P5 -> publicar
F02 Aluno treina:               A1 -> A2 -> A3
    casos: app fechado no meio, série pendente, rotina republicada durante o treino
F03 Personal acompanha e ajusta: P1 -> P7 -> P3 -> P5
F04 Administração distribui:    G1 -> G2
F05 Aluno entra por link:       T2 -> T1 -> A1
F06 Anamnese:                   P9 -> A5 -> P10
F07 Cobrança recorrente:        P11 -> P12 -> A7
    casos: vencida, paga em duplicidade, aluno bloqueado
F08 Recuperar aluno parado:     P14 -> P15
F09 Venda pela página:          V1 -> pagamento -> P2
F10 Desafio:                    P19 -> V2 -> A2 -> virar aluno
```

## Componentes

| componente | variantes | usado em |
| --- | --- | --- |
| Botão | principal, secundário, discreto, perigo | todas |
| Campo, seletor, área de texto | com erro, com unidade (kg, reps) | P2, P5, A2, A3 |
| Busca e filtros | por texto, por grupo | P2, P6, G2, G3 |
| Cartão | informação, clicável | todas |
| Linha de série | a fazer, feita, aquecimento | P5, A2 |
| Cronômetro de descanso | contando, encerrado | A2 |
| Situação | sucesso, atenção, urgência, erro, informação | P1, P2, P7 |
| Calendário de frequência | semana, mês | P3, A4 |
| Gráfico de carga e tabela | com dados, vazio | P3, A4 |
| Navegação | inferior no celular, lateral no computador | todas |
| Janela de confirmação, aviso curto, estado vazio | | todas |

## Modelo de dados

Fase 1: ver o desenho. Entidades das fases seguintes, inferidas das fontes:

```
Questionario   personal, titulo, perguntas[]          evidência: fonte 1       confiança: alta
Resposta       questionario, aluno, respostas, data   evidência: fonte 3       confiança: alta
Avaliacao      aluno, tipo, protocolo, medidas, data  evidência: ajuda         confiança: média
PlanoPagamento personal, valor, meses, recorrente     evidência: ajuda         confiança: alta
Fatura         aluno, plano, vencimento, valor, situacao  evidência: fonte 4   confiança: alta
Despesa        personal, descricao, valor, data       evidência: fonte 4       confiança: média
Notificacao    personal, titulo, texto, tipo, quando, destinatarios  ajuda     confiança: alta
Aula           personal, aluno, inicio, fim           evidência: fonte 1       confiança: suposição
Documento      aluno, arquivo, tipo                   evidência: fonte 1       confiança: média
PaginaVenda    personal, planos, depoimentos          evidência: fonte 4       confiança: média
Desafio        personal, rotina, inicio, fim, inscritos  evidência: ajuda      confiança: alta
```

## Fora do escopo

- Marca, textos, vídeos e materiais do MFIT.
- Pontos MFIT e cupons: dependem de acordos com lojas.
- Cursos e conteúdo exclusivo.
- Carteira própria com guarda de dinheiro: exige instituição financeira. A fase 4 usa um provedor de pagamento.

## Tamanho

34 telas, 10 fluxos. Partes difíceis: permissões entre perfis, versões do treino, cobrança recorrente e dados de saúde.
**Tamanho: XL.** Por isso as seis fases.
