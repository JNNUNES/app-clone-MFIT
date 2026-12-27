# Desenho: app completo de treino (aluno, personal e gestão)

Data: 2026-12-27. Situação: **aguardando aprovação**. Nada foi programado.

Legenda: **[pedido]** = dito pelo dono do projeto. **[proposta]** = decisão minha, pode ser trocada.

## 1. Intenção

- **[pedido]** Recriar as funções do MFIT Personal para aluno, personal, administração e gestão.
- **[pedido]** App completo, feito do zero, neste repositório público.
- **[pedido]** No futuro, levar essas funções para o IFApp.

## 2. Metas e limites

**Metas**
- O ciclo principal funciona de ponta a ponta: o personal monta, o aluno treina, o personal acompanha e ajusta.
- Todas as áreas do MFIT têm lugar definido em uma fase.
- Cada área pode ser levada ao IFApp sem arrastar o app inteiro.

**Fora do escopo**
- Marca, logo, textos, vídeos, imagens e código do MFIT.
- Programa de pontos com lojas parceiras: depende de contratos comerciais.
- Cursos e conteúdo exclusivo da MFIT.
- Prescrição de dieta. O MFIT também não a tem como função própria.

**O que seria fracasso, mesmo funcionando**
- Copiar para cá código do IFApp, ou publicar segredo ou dado real de aluno.
- Um aluno ver dados de outro.
- Um treino antigo mudar porque o personal editou a rotina.

## 3. Caminhos avaliados

| Caminho | A favor | Contra |
|---|---|---|
| **A. React + Vite, dados fictícios primeiro, banco na fase 2 (escolhido) [proposta]** | mesma base do IFApp; dá para usar e corrigir as telas antes de criar contas e banco | a troca do armazenamento acontece na fase 2 |
| B. Next.js + Supabase desde o início, como no `clone-app` | login real desde o primeiro dia | tecnologia diferente do IFApp; exige criar o projeto no Supabase antes de ver qualquer tela |
| C. Aplicativo nativo com Expo | melhor uso sem internet e notificações | terceira tecnologia; levar ao IFApp seria reescrever |

Escopo escolhido pelo dono: **app completo do zero**, em vez de só o que falta no IFApp.

## 4. Perfis e permissões

| Ação | Aluno | Personal | Administração |
|---|---|---|---|
| Ver e editar aluno | só o próprio perfil | alunos vinculados a ele | cadastro e situação |
| Montar e publicar treino | não | alunos vinculados e modelos próprios | não |
| Registrar treino | só o próprio | não | não |
| Ver treinos feitos, cargas e feedback | só os próprios | alunos vinculados | **não** |
| Ver anamnese e avaliações | só as próprias | alunos vinculados | **não** |
| Gerir personais e vínculos | não | não | sim |
| Catálogo geral de exercícios | ver | ver e criar os próprios | gerir |

**[proposta]** O MFIT informa que não tem funções para academias ou estúdios. A área de administração, portanto, é desenho próprio: um responsável que gerencia vários personais, sem acesso a dados de saúde nem de treino. O que o MFIT chama de gestão (alunos, finanças, retenção) fica no perfil do personal.

## 5. Fases

Cada fase termina com algo utilizável e tem seu próprio plano. As fases 2 a 6 ganham desenho detalhado antes de começar.

| Fase | Entrega | Depende de |
|---|---|---|
| **1. Treino** | alunos, exercícios, rotinas, execução, feedback, frequência, evolução de carga, administração básica; dados fictícios no navegador | aprovação deste desenho |
| **2. Contas e banco** | login, papéis, link de cadastro, permissões aplicadas no banco | projeto Supabase criado pelo dono |
| **3. Saúde** | anamnese (PAR-Q, padrão, personalizada), avaliação física por protocolo, neuromotora, postural com fotos | fase 2; revisão de privacidade (LGPD) antes de dados reais |
| **4. Financeiro** | planos de pagamento, faturas avulsas e recorrentes, despesas, bloqueio de inadimplente; depois Pix, boleto e cartão | fase 2; escolha do provedor de pagamento, que gera custo |
| **5. Retenção e comunicação** | classificação de engajamento, resumo do mês, notificações (na hora, agendadas, recorrentes), agenda, documentos | fase 2 |
| **6. Crescimento** | página de vendas, grupos de desafio, sugestão de treino por IA, lojas de aplicativos | fases 4 e 5; IA e lojas geram custo |

### Regra de engajamento (fase 5) [proposta]

As faixas publicadas pelo MFIT deixam intervalos sem classificação (por exemplo, 11 a 30 dias). Aqui a regra cobre todos os casos, avaliada nesta ordem, com `d` = dias desde o último treino:

1. Nunca treinou: **novo** até 7 dias após o cadastro; depois, conta `d` a partir do cadastro.
2. `d` maior que 30: **abandono**.
3. `d` de 5 a 30: **em risco**.
4. `d` de 0 a 4, com pausa de 5 dias ou mais encerrada nos últimos 7 dias: **recuperado**.
5. `d` de 0 a 2, com 3 treinos ou mais nos últimos 7 dias: **engajado**.
6. Demais casos: **oscilando**.

## 6. Fase 1 em detalhe

### Telas

| ID | Tela | Perfil | O que faz | Estados |
|---|---|---|---|---|
| T0 | Entrada | todos | escolhe um usuário fictício; aviso visível de demonstração | |
| P1 | Início | personal | alunos ativos, treinos da semana, feedbacks sem resposta | sem alunos |
| P2 | Alunos | personal | buscar, adicionar, editar, arquivar, recuperar | vazio, sem resultado |
| P3 | Ficha do aluno | personal | rotina atual, calendário de frequência, evolução de carga, feedbacks | sem rotina, sem treinos |
| P4 | Biblioteca de treinos | personal | modelos: criar, duplicar, excluir, atribuir a aluno | vazio |
| P5 | Editor de rotina | personal | treinos (A, B, C), exercícios, séries, combinação de exercícios, ordem, publicar | rascunho, publicado |
| P6 | Exercícios | personal | buscar, filtrar por grupo e equipamento, favoritar, criar próprio | sem resultado |
| P7 | Feedbacks | personal | ler e responder | vazio |
| P8 | Frequência | personal | treinos por aluno no período escolhido | sem dados |
| A1 | Início | aluno | próximo treino e semana | sem rotina |
| A2 | Treino | aluno | registrar carga e repetições por série, descanso, observações do personal | em andamento, retomado |
| A3 | Finalizar | aluno | resumo e feedback obrigatório | séries pendentes |
| A4 | Evolução | aluno | histórico, carga por exercício em gráfico e tabela, respostas do personal | vazio |
| G1 | Início | administração | total de personais, alunos ativos, alunos sem personal | |
| G2 | Pessoas | administração | cadastrar personal e aluno, ativar, desativar, trocar vínculo | vazio |
| G3 | Catálogo | administração | gerir os exercícios gerais | sem resultado |

Esboço das telas principais no celular:

```
 PERSONAL · Início             ALUNO · Treino A
+--------------------------+  +--------------------------+
| Alunos ativos         12 |  | Supino reto       2 de 6 |
| Treinos na semana     31 |  | 3 x 8-12 · descanso 60 s |
| Feedbacks sem resposta 4 |  | "Desça controlando"      |
+--------------------------+  | 1  [ 40 kg ] [ 12 ]  ok  |
| + Aluno     + Rotina     |  | 2  [ 40 kg ] [ 10 ]  ok  |
+--------------------------+  | 3  [ 40 kg ] [    ]      |
| Início Alunos Treinos    |  | Descanso 00:42   Pular   |
|          Feedbacks  Mais |  | Anterior         Próximo |
+--------------------------+  +--------------------------+
```

### Fluxos

1. Personal cadastra o aluno, cria a rotina ou copia um modelo, e publica.
2. Aluno abre o próximo treino, registra as séries, finaliza com feedback.
3. Personal lê o feedback, responde, vê a frequência e a carga, ajusta e publica de novo.
4. Administração cadastra um personal e define quem atende cada aluno.

### Regras

- **Modelo é copiado, não ligado.** Mudar o modelo não altera a rotina de quem já a recebeu.
- **Publicar cria uma versão numerada que não muda mais.** O treino feito aponta para a versão usada. O aluno só vê a última publicada, e quem já começou um treino termina na versão em que começou.
- **Próximo treino:** o seguinte ao último concluído, na ordem da rotina; volta ao primeiro depois do último.
- **Feedback obrigatório** ao finalizar: nota de esforço de 1 a 5; texto opcional.
- **Séries pendentes** não impedem finalizar, mas o app avisa antes. Só série marcada como feita conta.
- **Treino em andamento** é salvo a cada mudança e retomado se o app fechar.
- **Carga anterior** aparece como sugestão no campo.
- **Aluno arquivado** some das listas e não treina; o histórico fica guardado e volta ao recuperar.
- **Um aluno tem um personal por vez.** Ao trocar o vínculo, o novo personal vê o histórico e o antigo deixa de ver.
- **Uma rotina ativa por aluno.** Publicar outra arquiva a anterior, e o próximo treino volta ao primeiro.
- **Personal desativado** não entra mais; os alunos dele ficam sem personal, continuam treinando a rotina atual e aparecem para a administração redistribuir.
- **Exercícios combinados** são feitos em rodadas; o descanso começa ao fim de cada rodada.
- **Datas:** o dia do treino segue o fuso do aparelho.

### Dados

```
Usuario      id, nome, email, papel, ativo, criadoEm
Vinculo      id, personalId, alunoId, inicio, fim
Exercicio    id, nome, grupo, equipamento, instrucoes, criadoPor (vazio = geral)
Favorito     personalId, exercicioId
Rotina       id, personalId, alunoId (vazio = modelo), nome, rascunho, arquivada
Versao       id, rotinaId, numero, publicadaEm, treinos[]
  treino     id, nome, itens[]
  item       id, exercicioId, nomeExercicio, bloco (combinados), observacao, series[]
  serie      tipo (normal | aquecimento), repeticoes, carga, descansoSeg
Sessao       id, alunoId, versaoId, treinoId, inicio, fim, esforco, comentario,
             resposta, respondidaEm
SerieFeita   sessaoId, itemId, numero, carga, repeticoes, feita
```

O nome do exercício fica gravado na versão, para o histórico não mudar se o catálogo mudar.

### Construção [proposta]

- React 19 e Vite, em JavaScript e CSS próprio, para telas de celular primeiro e também computador.
- **Todo acesso a dados passa por um único módulo**, com funções assíncronas. Na fase 1 ele usa o armazenamento do navegador; na fase 2, o Supabase. As telas não mudam.
- **Permissões da seção 4 em uma função testada.** Na fase 1 isso organiza as telas, mas **não é segurança real**: os dados ficam no próprio navegador. A segurança real vem na fase 2, no banco.
- Pacotes: `react`, `react-dom`, `vite`, `@vitejs/plugin-react` e `@playwright/test`. Gráficos em SVG, sem biblioteca.
- Exercícios: cerca de 60, com nomes e instruções escritos para este projeto, sem vídeo.
- Visual com a paleta definida pelo dono (escuro, grafite e turquesa), em `replica/design/`. Nome provisório na tela: **Meu Treino**, definido em um só lugar.
- Acessibilidade: uso por teclado, rótulos em todos os campos e contraste AA.

### Pronto quando

1. Os quatro fluxos passam em teste automático no navegador, em tamanho de celular e de computador.
2. Há teste para: permissões, próximo treino, versão publicada que não muda, retomada do treino e frequência.
3. Um aluno não abre dados de outro nem alterando o endereço da página.
4. Recarregar a página no meio do treino não perde séries.
5. Nenhum dado real, chave ou material do MFIT está no repositório.

## 7. Riscos

- **Tamanho.** São vários produtos em um. A ordem das fases existe para haver algo utilizável desde a primeira.
- **Trabalho repetido.** O IFApp já tem treino e administração em piloto. Na junção será preciso escolher uma versão de cada.
- **Dados de saúde e pagamento** exigem revisão jurídica antes de uso com pessoas reais. Não cadastrar menores de 18 anos até lá.
- **Repositório público.** O nome dele cita a marca MFIT; recomendo trocar antes de divulgar o app.

## 8. Fontes

Só páginas públicas, consultadas em 2026-12-27: [site](https://www.mfitpersonal.com.br/), [central de ajuda](https://ajuda.mfitpersonal.com.br/) e [termos de uso](https://termosdeuso.mfitpersonal.com.br/). Nenhuma tela interna foi observada: as telas acima são desenho próprio a partir das funções descritas.
