# Desenho: fase 2, contas e banco

Data: 2026-12-30. Situação: **aprovado e construído** em 30/12/2026, só no computador local. O resultado está em `replica/build-log.md`.

Complementa o [desenho geral](2026-12-27-app-completo-design.md). As regras de treino da fase 1 continuam valendo, salvo o que estiver escrito aqui.

Legenda: **[pedido]** = dito pelo dono do projeto. **[proposta]** = decisão minha, pode ser trocada.

## 1. Intenção

- **[pedido]** Desenhar a fase 2: login, papéis, link de cadastro e permissões aplicadas no banco.
- **[pedido]** Uso só com testes fictícios.
- O motivo: na fase 1 os dados ficam no navegador e as permissões só organizam as telas. A partir da fase 2, quem impede um aluno de ver dados de outro é o banco.

## 2. Metas e limites

**Metas**
- Cada pessoa entra com e-mail e senha próprios.
- Nenhuma consulta feita direto ao banco devolve dados que a pessoa não pode ver, mesmo sem passar pelas telas.
- O treino em andamento não se perde se a conexão cair.
- Tudo roda no computador do dono, sem conta externa e sem custo.

**Fora desta fase**
- Alunos reais, publicação na internet e envio de e-mails de verdade. Isso vira a etapa **Abertura** (seção 9).
- Foto e vídeo nos exercícios: passam para a fase 3, junto com as fotos da avaliação.
- Entrar com Google ou Apple, verificação em duas etapas e troca de e-mail depois da conta ativada.
- Abrir ou recarregar o app sem internet: precisa do app instalável, previsto com as notificações na fase 5.

**O que seria fracasso, mesmo funcionando**
- Uma permissão existir só na tela, e não no banco.
- Uma chave de administrador do banco chegar ao navegador ou ao repositório.
- Perder séries registradas por falha de conexão.

## 3. Caminhos avaliados

| Caminho | A favor | Contra |
|---|---|---|
| **A. Supabase no computador do dono; internet depois (escolhido)** | sem custo; permite testar cada regra sem expor nada | exige Docker ligado e baixar as ferramentas do Supabase |
| B. Direto no Supabase da internet | menos instalação | erros e testes no banco que depois seria o de verdade |
| C. Banco do IFApp | adianta a junção | um erro aqui pode afetar o IFApp |

O caminho A foi apresentado como recomendação, e o dono seguiu sem objeção.

**[proposta]** O armazenamento da fase 1 é **substituído**, não mantido em paralelo: duas versões dobrariam o trabalho e os testes. Consequência: para abrir o app será preciso ligar o Docker e o banco. A versão sem banco continua guardada na ramificação `fase-1-treino`. Os dados de teste que estão no navegador não são levados para o banco.

## 4. Contas

### Convite

1. O personal cadastra o aluno, como hoje. O cadastro existe mesmo sem conta.
2. O app gera um **link de convite**, que o personal copia e envia por onde quiser.
3. O aluno abre o link, confere nome e e-mail, e cria a senha.
4. Chega um e-mail de confirmação. Ao confirmar, ele entra.

A administração usa o mesmo caminho para personais e alunos.

Regras:
- O link vale **7 dias** e uma única vez. Gerar outro cancela o anterior.
- O banco guarda só o resumo criptográfico do código do link, nunca o código.
- **Sem convite válido não se cria conta**, nem chamando o serviço de login diretamente. O e-mail precisa ser o mesmo do cadastro.
- O personal só convida os próprios alunos. Ninguém convida para o perfil de administração.
- Cadastro arquivado ou desativado não aceita convite.
- Até a conta ser criada, o personal ou a administração pode corrigir o e-mail. Depois disso, edita só o nome.
- Se o e-mail já tiver cadastro, o app recusa e orienta a procurar a administração para trocar o vínculo.

**[proposta]** A confirmação por e-mail é um passo a mais para o aluno. Ela evita que um e-mail digitado errado entregue a recuperação de senha a um estranho.

### Entrar, recuperar e sair

- Senha com 10 caracteres ou mais.
- A resposta de erro é a mesma para e-mail inexistente e senha errada. Ao pedir recuperação, a resposta também é sempre a mesma.
- Os links de e-mail abrem uma tela com botão. Assim funcionam em outro aparelho e não são gastos por filtros de e-mail que abrem links sozinhos.
- A sessão continua aberta no aparelho até a pessoa sair, e vale para todas as abas. Para testar personal e aluno lado a lado, será preciso usar uma janela anônima para um deles.
- Pessoa desativada perde o acesso na hora, mesmo com o app aberto.
- Sair com treino ainda não enviado mostra um aviso antes.

### Cancelar cadastro [proposta]

Pede a senha de novo e avisa que não tem volta.

| Quem cancela | O que é apagado | O que fica |
|---|---|---|
| Aluno | conta, nome, e-mail, vínculos, rotinas, treinos e comentários | nada; o personal deixa de ver o histórico |
| Personal | conta, nome, e-mail, vínculos, modelos, favoritos e exercícios próprios | rotinas dos alunos, versões publicadas e respostas dadas, sem o nome dele; os alunos ficam sem personal e seguem treinando |
| Administração | conta, nome e e-mail | catálogo geral; a última conta de administração não pode ser cancelada |

Arquivar continua sendo a opção que preserva o histórico.

## 5. Telas

| ID | Tela | O que faz | Estados |
|---|---|---|---|
| C1 | Entrar (substitui T0) | e-mail e senha; "Esqueci a senha" | dados incorretos, muitas tentativas, sem conexão |
| C2 | Convite | mostra nome e e-mail; cria a senha | vencido, já usado, inválido |
| C3 | Esqueci a senha | pede o e-mail | enviado |
| C4 | Link do e-mail | confirma a conta ou cria a nova senha | vencido, já usado |
| C5 | Conta (todos os perfis) | dados, sair, cancelar cadastro | treino por enviar |

Mudam pouco:
- **Ficha do aluno (P3) e Pessoas (G2):** situação da conta (`Sem convite`, `Convite até 06/01`, `Conta ativa`) e botão **Copiar link de convite**.
- **Treino (A2) e Finalizar (A3):** aviso discreto de conexão.
- **Editor (P5):** aviso quando a rotina mudou em outra aba.

```
 ENTRAR                        FICHA DO ALUNO
+--------------------------+  +--------------------------+
| Meu Treino               |  | Ana                      |
| E-mail  [              ] |  | Convite até 06/01        |
| Senha   [              ] |  | [ Copiar link de convite]|
| [        Entrar        ] |  +--------------------------+
| Esqueci a senha          |   TREINO, SEM CONEXÃO
+--------------------------+  +--------------------------+
| Ainda não tem conta?     |  | Sem conexão. 3 séries    |
| Peça o link ao seu       |  | guardadas neste aparelho.|
| personal.                |  | 1  [ 40 kg ] [ 12 ]  ok  |
+--------------------------+  +--------------------------+
```

A faixa "Demonstração com dados fictícios. Não cadastre pessoas reais." continua em todas as telas.

## 6. Treino com conexão ruim

- **Começar** um treino precisa de conexão. Dali em diante, registrar séries e finalizar funcionam sem ela, com o app aberto.
- Cada mudança é gravada primeiro no aparelho e depois enviada, na ordem em que foi feita. O envio é retomado quando a conexão volta e quando o app abre.
- Enviar a mesma mudança duas vezes não duplica séries nem treinos.
- O treino finalizado sem conexão aparece como **por enviar** até chegar ao banco. O personal só o vê depois disso.
- Se o banco recusar um envio, o app explica o motivo e **mantém a cópia no aparelho**. Nada é apagado em silêncio.
- Um aluno tem um treino aberto por vez. Abrir em outro aparelho continua o mesmo treino; se os dois mudarem a mesma série, vale a última que chegar.
- As mudanças guardadas pertencem a quem as registrou. Outra pessoa no mesmo aparelho não as vê nem as envia.
- Limite conhecido: se o celular fechar o app sem conexão, ele só reabre com internet. As séries guardadas continuam lá e são enviadas nesse momento.

## 7. Dados e permissões

### Tabelas

```
perfis      id, conta (vazia até ativar), nome, email único, papel, ativo, criado_em
convites    perfil, resumo do código, validade, usado_em, criado_por
vinculos    personal, aluno, inicio, fim            um ativo por aluno
exercicios  nome, grupo, equipamento, instrucoes, dono (vazio = geral), ativo
favoritos   personal, exercicio                     par único
rotinas     personal, aluno (vazio = modelo), nome, rascunho, arquivada, revisao
versoes     rotina, aluno, numero, nome, treinos, publicada_em     nunca muda
sessoes     aluno, versao, treino, dia, inicio, fim, series, esforco, comentario,
            resposta, respondida_em                 uma aberta por aluno
```

As séries ficam dentro da sessão, no mesmo formato que as telas já usam. Isso substitui a tabela `series_feitas` prevista em `replica/architecture.md`.

### Quem alcança o quê

| Tabela | Aluno | Personal | Administração |
|---|---|---|---|
| perfis | o próprio | o próprio e os alunos vinculados | todos |
| convites | nada | situação dos convites dos seus alunos | situação de todos |
| vinculos | os próprios | os próprios, ativos | todos |
| exercicios | nada: a versão já traz nome e instruções | gerais e próprios | gerais |
| favoritos | nada | os próprios | nada |
| rotinas | nada: contém o rascunho | modelos próprios e as dos alunos vinculados | nada |
| versoes | as próprias | as dos alunos vinculados | **nada** |
| sessoes | as próprias | as dos alunos vinculados | **nada** |

Garantias no banco:
- Toda tabela nega acesso por padrão. Cada permissão é liberada por uma regra escrita e testada.
- Ninguém altera o próprio papel, a própria situação ou o próprio vínculo.
- Versão publicada não pode ser alterada nem apagada pelo app. Só o cancelamento do cadastro do aluno a remove.
- O personal só escreve a resposta na sessão do aluno; cargas e repetições são só do aluno.
- Ações com várias etapas (publicar, trocar vínculo, desativar, aceitar convite, finalizar, cancelar) acontecem inteiras ou não acontecem.
- As validações da fase 1 (esforço de 1 a 5, carga de 0 a 1000, nome de até 80 letras) também valem no banco.

**Limite que precisa ficar claro:** essas regras valem para quem usa o app. Quem administra o projeto do banco consegue ver todos os dados por fora do app.

## 8. Construção [proposta]

- **Banco e login:** Supabase (Postgres e Auth) rodando em Docker no computador. A estrutura do banco fica em arquivos SQL numerados em `supabase/migrations/`, os mesmos que servirão na Abertura.
- **App:** `src/dados.js` mantém os nomes das funções. Leituras consultam as tabelas, já filtradas pelas regras; ações com várias etapas chamam funções do banco. As telas mudam só no que a seção 5 lista.
- **Fila de envio** do treino em um arquivo próprio, com teste próprio.
- **Bloqueio de cadastro sem convite:** função do banco chamada pelo Supabase antes de criar qualquer conta.
- **Duas abas:** salvar uma rotina que mudou em outro lugar é recusado, com a opção de recarregar. Substitui o "vale a última gravação" da fase 1.
- **Listas longas:** o Supabase devolve no máximo 1.000 linhas por consulta, por padrão. Contagens e resumos são calculados no banco, e o histórico carrega em partes, para nada sumir sem aviso.
- **Pessoas fictícias:** as mesmas da fase 1, com uma senha de teste escrita no README. O comando que as cria **se recusa a rodar** contra um endereço que não seja o próprio computador.
- **E-mails de teste:** ficam em uma caixa local que vem com o Supabase. Nenhum sai do computador.
- **Comandos:** `npm run banco` liga o banco, aplica a estrutura e, só se ele estiver vazio, cria as pessoas fictícias; `npm run banco:parar` desliga e guarda os dados; `npm run banco:zerar` apaga tudo e recomeça; `npm run dev` abre o app.

Instalações necessárias, todas gratuitas:

| Item | Para quê |
|---|---|
| `@supabase/supabase-js` | o app conversar com o banco |
| `supabase` (só desenvolvimento) | ligar o banco local |
| imagens do Supabase para Docker | o banco em si; é um download grande, na primeira vez |

### Pronto quando

1. Os 9 cenários de tela da fase 1 passam com login de verdade, em tamanho de celular e de computador. Cada teste cria as próprias pessoas e as remove no fim, para não interferir em outro teste nem no que o dono estiver experimentando.
2. Para cada linha da tabela de permissões há um teste que entra como cada perfil, **chama o banco diretamente** e confirma o que é permitido e o que é negado.
3. Criar conta sem convite, com convite vencido, usado ou de outro e-mail é recusado, também direto no serviço de login.
4. Convite, confirmação, recuperação de senha e cancelamento passam de ponta a ponta com a caixa de e-mail local.
5. Cortar a conexão no meio do treino, registrar séries, finalizar e reconectar resulta em um único treino completo no banco.
6. Pessoa desativada com o app aberto não lê nem grava mais nada.
7. A busca por segredos não encontra chave no repositório nem nos arquivos gerados para o navegador, além da chave pública do banco local.

## 9. Etapa seguinte: Abertura

Só com autorização, depois da fase 2 aprovada em testes. Antes do primeiro aluno real:

- Projeto Supabase na internet, de preferência em São Paulo, e hospedagem do app.
- Serviço de e-mail próprio: o envio padrão do Supabase só atende a equipe do projeto, e projetos gratuitos novos não podem mudar o texto dos e-mails sem ele.
- Cópia de segurança e plano que não seja pausado por falta de uso.
- Proteção contra robôs no login, e criação da primeira conta de administração pelo dono.
- Termos de uso, política de privacidade, revisão de LGPD e regra de idade mínima.
- Troca do nome do repositório, que cita a marca MFIT.
- Teste em celular de verdade e com leitor de tela.

## 10. Riscos

- **Docker no Windows** consome memória, e a primeira instalação demora. Se não funcionar neste computador, a alternativa é o caminho B, que precisa de nova aprovação.
- **Regra de acesso errada** é o erro mais grave possível. Por isso os testes chamam o banco direto, sem depender das telas.
- **A fila de envio** é a parte mais delicada do código novo. Fica isolada e é testada com cortes de conexão.
- **Junção com o IFApp:** as pessoas e os vínculos daqui precisarão ser combinados com os de lá. Essa decisão não é tomada nesta fase.

## 11. Fontes

Documentação do Supabase consultada em 2026-12-30: [envio de e-mails](https://supabase.com/docs/guides/auth/auth-smtp), [modelos de e-mail](https://supabase.com/docs/guides/auth/auth-email-templates), [controle de criação de contas](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook), [teste local do login](https://supabase.com/docs/guides/auth/testing-auth-flows) e [pausa de projetos gratuitos](https://supabase.com/docs/guides/platform/free-project-pausing).
