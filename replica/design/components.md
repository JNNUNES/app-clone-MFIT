# Componentes

Estilo: escuro, esportivo e minimalista. Preto e grafite dominam; turquesa só em ação principal, item ativo e série feita. Sem degradês. Prévia: `preview.html`.

Regras para todos:
- Usar só as variáveis de `tokens.css`, sem cor ou medida solta.
- Foco visível: contorno de 2px em `accent`, afastado 2px.
- Área de toque mínima de 44px.
- Situação sempre com ícone ou texto, nunca só com cor.
- Respeitar a preferência de movimento reduzido.

```
Botão
  variantes  principal (accent), secundário (surface-2 + border-input), discreto (texto accent), perigo (danger)
  estados    normal, ponteiro, foco, desativado, carregando (mantém o texto)
  regra      um botão principal por tela
  usado em   todas

Campo, seletor e área de texto
  medidas    altura control, raio md, borda border-input
  estados    vazio, preenchido, foco, erro (borda danger + mensagem ligada ao campo), desativado
  regra      rótulo sempre visível; unidade (kg, reps) dentro do campo, à direita
  usado em   P2, P3, P5, P6, A2, A3, G2, G3

Cartão
  medidas    surface, borda border, raio lg, espaço sp-4
  variantes  informação; clicável (é um link ou botão real, com foco)
  usado em   todas

Situação (etiqueta)
  variantes  sucesso, atenção, urgência, erro, informação
  forma      fundo surface-2, ícone e texto na cor da situação
  usado em   P1, P2, P3, P7, G2

Linha de série
  conteúdo   número ou "A" (aquecimento), carga, repetições, botão de feita
  estados    a fazer, feita (marca preenchida em accent), carga anterior sugerida
  teclado    Tab percorre carga, repetições e feita; teclado numérico no celular
  usado em   P5 (planejada), A2 (registro)

Cronômetro de descanso
  conteúdo   tempo restante, barra, botões "+15 s" e "Pular"
  estados    contando, encerrado (aviso em texto)
  a11y       anuncia só o início e o fim, não cada segundo
  usado em   A2

Escala de esforço
  forma      cinco opções de seleção única, com número e palavra (1 Leve a 5 Máximo)
  usado em   A3

Calendário de frequência
  forma      semana ou mês; dia treinado com marca e texto acessível
  usado em   P3, A4

Gráfico de carga
  forma      linha única em accent, com pontos; tabela equivalente ao lado do gráfico
  estados    vazio, um só registro, preenchido
  usado em   P3, A4

Navegação
  celular    barra inferior com até 5 itens, ícone e texto
  computador lateral de 240px a partir de 900px
  ativo      cor accent, traço e aria-current
  usado em   todas

Janela de confirmação
  base       elemento <dialog>; foco volta ao botão de origem; Esc cancela
  usado em   arquivar, excluir modelo, finalizar com séries pendentes, trocar vínculo

Aviso curto
  forma      surface-2, texto, some em 5 s; erros permanecem até fechar
  a11y       role="status"; erros com role="alert"

Estado vazio
  conteúdo   o que falta e a ação que resolve
```
