# Registro de construção

Fase 1, construída em 27/12/2026 com dados fictícios guardados no navegador. "Pronto" quer dizer: funciona a 390 e 1440 px, sem sobra lateral a 320 px e sem erro no console.

| Tela | Situação | O que ficou de fora |
|---|---|---|
| T0 Entrada | trocada | virou C1 na fase 2 |
| P1 Início | pronto | |
| P2 Alunos | pronto | |
| P3 Ficha do aluno | pronto | |
| P4 Biblioteca de treinos | parcial | só um modelo de exemplo |
| P5 Editor de rotina | pronto | |
| P6 Exercícios | pronto | vídeo e imagem ficam para a fase 3 |
| P7 Feedbacks | pronto | |
| P8 Frequência | pronto | |
| A1 Início | pronto | |
| A2 Treino | pronto | o descanso não toca som nem vibra |
| A3 Finalizar | pronto | |
| A4 Evolução | pronto | |
| G1 Início | pronto | |
| G2 Pessoas | pronto | |
| G3 Catálogo | pronto | |

## Fase 2, construída em 30/12/2026

Login, convites, permissões no banco e treino que resiste à queda de conexão. Só no computador local, com pessoas fictícias.

| Tela | Situação | O que ficou de fora |
|---|---|---|
| C1 Entrar | pronto | |
| C2 Convite | pronto | o personal envia o link por conta própria; o app não manda mensagem |
| C3 Esqueci a senha | pronto | |
| C4 Link do e-mail | pronto | |
| C5 Conta | pronto | |

Conferido com testes automáticos:
- `npm test`: regras, fila de envio, camada de dados, convites e permissões direto no banco.
- `npm run e2e`: cada cenário a 390 e 1440 px, no Chromium.

Não conferido: celular físico, leitor de tela, outros navegadores, envio de e-mail de verdade, muitas pessoas ao mesmo tempo.

## Limites conhecidos

- Se o celular fechar o app sem conexão, ele só reabre com internet. O que faltava enviar continua guardado e segue nesse momento.
- Quem administra o projeto do banco vê todos os dados por fora do app.
- A situação "Convite até" usa o relógio do aparelho; quem decide se o convite vale é o banco.
- A busca carrega a lista inteira e filtra na tela. Serve para centenas de pessoas por personal; milhares pedem filtro no banco.
