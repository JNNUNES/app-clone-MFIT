// Catálogo geral. Nomes e instruções escritos para este projeto.
const E = (id, nome, grupo, equipamento, instrucoes) => ({ id, nome, grupo, equipamento, instrucoes, criadoPor: null, ativo: true })

export const EXERCICIOS = [
  E('supino-reto-barra', 'Supino reto com barra', 'Peito', 'Barra', 'Escápulas juntas no banco. Desça até perto do peito e empurre sem tirar o quadril do apoio.'),
  E('supino-reto-halteres', 'Supino reto com halteres', 'Peito', 'Halteres', 'Desça os halteres ao lado do peito e suba aproximando as mãos.'),
  E('supino-inclinado-halteres', 'Supino inclinado com halteres', 'Peito', 'Halteres', 'Banco pouco inclinado. Cotovelos apontando para baixo, não para os lados.'),
  E('supino-maquina', 'Supino na máquina', 'Peito', 'Máquina', 'Ajuste o banco para a pegada ficar na linha do peito.'),
  E('crucifixo-maquina', 'Crucifixo na máquina', 'Peito', 'Máquina', 'Cotovelos levemente dobrados. Feche os braços e volte devagar.'),
  E('crossover', 'Crucifixo na polia', 'Peito', 'Polia', 'Tronco firme, um pé à frente. Junte as mãos diante do corpo.'),
  E('flexao', 'Flexão de braço', 'Peito', 'Peso do corpo', 'Corpo em linha reta. Se precisar, apoie os joelhos.'),

  E('puxada-frente', 'Puxada pela frente', 'Costas', 'Polia', 'Puxe a barra até a parte alta do peito, levando os cotovelos para baixo.'),
  E('barra-fixa', 'Barra fixa', 'Costas', 'Peso do corpo', 'Suba até o queixo passar da barra. Desça com controle.'),
  E('remada-curvada', 'Remada curvada', 'Costas', 'Barra', 'Tronco inclinado e coluna neutra. Puxe a barra na direção do umbigo.'),
  E('remada-baixa', 'Remada baixa', 'Costas', 'Polia', 'Sente com o tronco ereto e puxe até o abdômen sem balançar.'),
  E('remada-unilateral', 'Remada unilateral', 'Costas', 'Halteres', 'Uma mão apoiada no banco. Leve o cotovelo para trás, rente ao corpo.'),
  E('remada-maquina', 'Remada na máquina', 'Costas', 'Máquina', 'Peito no apoio. Puxe juntando as escápulas.'),
  E('pulldown', 'Pulldown com braços estendidos', 'Costas', 'Polia', 'Braços quase retos. Leve a barra até as coxas.'),

  E('desenvolvimento-halteres', 'Desenvolvimento com halteres', 'Ombros', 'Halteres', 'Empurre para cima sem arquear a lombar.'),
  E('desenvolvimento-maquina', 'Desenvolvimento na máquina', 'Ombros', 'Máquina', 'Costas no apoio e pegada na altura dos ombros.'),
  E('elevacao-lateral', 'Elevação lateral', 'Ombros', 'Halteres', 'Suba até a linha dos ombros, sem impulso.'),
  E('elevacao-lateral-polia', 'Elevação lateral na polia', 'Ombros', 'Polia', 'Cabo por trás do corpo. Suba devagar até a linha do ombro.'),
  E('elevacao-frontal', 'Elevação frontal', 'Ombros', 'Halteres', 'Suba os braços à frente até a altura dos ombros.'),
  E('crucifixo-inverso', 'Crucifixo inverso', 'Ombros', 'Máquina', 'Abra os braços para trás sem encolher os ombros.'),
  E('puxada-rosto', 'Puxada para o rosto', 'Ombros', 'Polia', 'Corda na altura dos olhos. Puxe abrindo os cotovelos.'),

  E('rosca-direta', 'Rosca direta', 'Bíceps', 'Barra', 'Cotovelos parados ao lado do corpo.'),
  E('rosca-alternada', 'Rosca alternada', 'Bíceps', 'Halteres', 'Gire a palma para cima enquanto sobe.'),
  E('rosca-martelo', 'Rosca martelo', 'Bíceps', 'Halteres', 'Palmas voltadas uma para a outra durante todo o movimento.'),
  E('rosca-polia', 'Rosca na polia', 'Bíceps', 'Polia', 'Mantenha a tensão do cabo também na descida.'),
  E('rosca-maquina', 'Rosca na máquina', 'Bíceps', 'Máquina', 'Braços inteiros no apoio. Não estenda com tranco.'),

  E('triceps-corda', 'Tríceps na corda', 'Tríceps', 'Polia', 'Cotovelos fixos. Abra a corda no fim do movimento.'),
  E('triceps-barra', 'Tríceps na barra', 'Tríceps', 'Polia', 'Empurre a barra para baixo sem mexer os ombros.'),
  E('triceps-testa', 'Tríceps testa', 'Tríceps', 'Barra', 'Deitado, dobre só os cotovelos e leve a barra perto da testa.'),
  E('triceps-frances', 'Tríceps francês', 'Tríceps', 'Halteres', 'Halter atrás da cabeça. Estenda os braços para cima.'),
  E('mergulho-banco', 'Mergulho no banco', 'Tríceps', 'Peso do corpo', 'Mãos no banco e quadril próximo dele. Desça até onde for confortável.'),

  E('agachamento-livre', 'Agachamento livre', 'Quadríceps', 'Barra', 'Pés firmes, joelhos na direção dos pés. Desça mantendo a coluna neutra.'),
  E('agachamento-smith', 'Agachamento guiado', 'Quadríceps', 'Máquina', 'Pés um pouco à frente da barra.'),
  E('agachamento-taca', 'Agachamento com halter à frente', 'Quadríceps', 'Halteres', 'Segure o halter junto ao peito e desça com o tronco ereto.'),
  E('leg-press', 'Leg press', 'Quadríceps', 'Máquina', 'Não tire a lombar do apoio nem trave os joelhos.'),
  E('cadeira-extensora', 'Cadeira extensora', 'Quadríceps', 'Máquina', 'Alinhe o joelho ao eixo da máquina e desça devagar.'),
  E('afundo', 'Afundo', 'Quadríceps', 'Halteres', 'Passo longo. O joelho de trás desce em direção ao chão.'),
  E('agachamento-bulgaro', 'Agachamento búlgaro', 'Quadríceps', 'Halteres', 'Pé de trás no banco. O peso fica na perna da frente.'),

  E('levantamento-romeno', 'Levantamento romeno', 'Posterior', 'Barra', 'Quadril para trás e barra rente às pernas. Joelhos pouco dobrados.'),
  E('stiff-halteres', 'Stiff com halteres', 'Posterior', 'Halteres', 'Desça até sentir alongar atrás da coxa, com a coluna neutra.'),
  E('mesa-flexora', 'Mesa flexora', 'Posterior', 'Máquina', 'Quadril colado no apoio durante todo o movimento.'),
  E('cadeira-flexora', 'Cadeira flexora', 'Posterior', 'Máquina', 'Puxe os calcanhares para baixo e volte sem soltar o peso.'),
  E('flexora-elastico', 'Flexão de joelhos com elástico', 'Posterior', 'Elástico', 'Prenda o elástico nos tornozelos e leve o calcanhar ao glúteo.'),

  E('elevacao-pelvica', 'Elevação pélvica', 'Glúteos', 'Barra', 'Costas no banco. Suba o quadril até alinhar com os joelhos.'),
  E('gluteo-polia', 'Coice na polia', 'Glúteos', 'Polia', 'Leve a perna para trás sem girar o quadril.'),
  E('cadeira-abdutora', 'Cadeira abdutora', 'Glúteos', 'Máquina', 'Abra as pernas com controle e feche devagar.'),
  E('abducao-elastico', 'Abdução com elástico', 'Glúteos', 'Elástico', 'Elástico acima dos joelhos. Passos laterais curtos.'),
  E('ponte-solo', 'Ponte no solo', 'Glúteos', 'Peso do corpo', 'Deitado, pés no chão. Suba o quadril e segure por um instante.'),

  E('panturrilha-em-pe', 'Panturrilha em pé', 'Panturrilha', 'Máquina', 'Suba ao máximo, segure e desça até alongar.'),
  E('panturrilha-sentado', 'Panturrilha sentado', 'Panturrilha', 'Máquina', 'Apoio sobre as coxas. Movimento completo e lento.'),
  E('panturrilha-degrau', 'Panturrilha no degrau', 'Panturrilha', 'Peso do corpo', 'Ponta dos pés no degrau. Segure em algo para se equilibrar.'),

  E('prancha', 'Prancha', 'Abdômen', 'Peso do corpo', 'Antebraços no chão e corpo reto. Conte cada 10 segundos como 1 repetição.'),
  E('abdominal-curto', 'Abdominal curto', 'Abdômen', 'Peso do corpo', 'Tire só as escápulas do chão, sem puxar o pescoço.'),
  E('elevacao-pernas', 'Elevação de pernas', 'Abdômen', 'Peso do corpo', 'Lombar no chão. Desça as pernas só até conseguir mantê-la apoiada.'),
  E('abdominal-polia', 'Abdominal na polia', 'Abdômen', 'Polia', 'Ajoelhado, enrole o tronco para baixo sem sentar.'),
  E('rotacao-polia', 'Rotação na polia', 'Abdômen', 'Polia', 'Gire o tronco com os braços estendidos e o quadril firme.'),

  E('levantamento-terra', 'Levantamento terra', 'Corpo inteiro', 'Barra', 'Barra rente às canelas e coluna neutra. Empurre o chão para subir.'),
  E('balanco-kettlebell', 'Balanço com kettlebell', 'Corpo inteiro', 'Kettlebell', 'A força vem do quadril. Os braços só acompanham.'),
  E('agachamento-desenvolvimento', 'Agachamento com desenvolvimento', 'Corpo inteiro', 'Halteres', 'Agache e, ao subir, empurre os halteres acima da cabeça.'),
  E('caminhada-carga', 'Caminhada com carga', 'Corpo inteiro', 'Kettlebell', 'Passos curtos e tronco ereto. Conte cada 10 passos como 1 repetição.'),
]
