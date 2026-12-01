# REQUIREMENTS.md — Requisitos funcionais

> **Fonte dos requisitos.** Este documento é mantido contra o briefing
> funcional de auditoria ao protótipo *Tennis IQ Tactical Edition*
> (`legacy/prototipo-tatica.html`), que define dez prioridades. A secção 0
> mapeia cada prioridade para os requisitos que a realizam e diz em que estado
> está. As fontes complementares são o README e o código da versão 1.1
> (`legacy/`) e os mockups (`docs/mockups/`); requisitos marcados com **(M)**
> vêm dos mockups e **(N)** são propostas acrescentadas por análise.

---

## 0. Mapa das prioridades da auditoria

| # | Prioridade | Requisitos | Estado |
| --- | --- | --- | --- |
| 1 | Motor tático modular, hierarquizado, cruzando capacidades próprias, perfil, vulnerabilidades, histórico e evidência do encontro | RF-10 a RF-19, RF-60 a RF-64 | ✅ 20 regras, 9 famílias, catálogo separado da aritmética; cada padrão com os sete campos pedidos |
| 2 | Avaliação do adversário: mão dominante, vulnerabilidades múltiplas, mobilidade lateral e frontal, botões diretos, confirmação em campo | RF-01 a RF-09 | ✅ |
| 3 | Perfil próprio que condicione efetivamente a estratégia | RF-100, RF-101 | ✅ exequibilidade por competência |
| 4 | Validação tática: hipóteses testáveis, quatro estados, recálculo | RF-20 a RF-22, RF-50 a RF-57 | ✅ |
| 5 | Encontro em curso num só ecrã; distinguir execução, estratégia e adaptação; decisões ligadas ao marcador | RF-30 a RF-45, RF-50 a RF-56 | ✅ |
| 6 | Competições obrigatórias, criação no formulário, duplicados, arquivo | RF-90 a RF-95 | ✅ |
| 7 | Memória competitiva: identificadores permanentes, eficácia histórica, isolado vs recorrente | RF-60 a RF-66 | ✅ |
| 8 | Dashboard: filtros globais, competição, eficácia, média móvel, recuperação e gestão de vantagem | RF-70 a RF-77 | ✅ |
| 9 | Correções técnicas: validação de sets, coerência de resultado, desistências, importação, ordenação, identificação, dados fictícios, formulários | RF-38, RF-43, RF-46, RF-84, RF-85, RF-106, RF-112, RN-01 a RN-12 | ✅ |
| 10 | Arquitetura separada, publicação, testes automáticos, documentação | secção 4 e ARCHITECTURE.md | ✅ 55 verificações automáticas |

A arquitetura proposta na auditoria — aplicação web mobile-first, GitHub,
Vercel e Supabase — foi confirmada como adequada. A justificação está em
ARCHITECTURE.md, secção 2, com a única divergência: não se usa ferramenta de
construção, por a pasta estar numa drive sincronizada e por a publicação na
Vercel ficar sem nenhum passo que possa falhar.

---

## 1. Objetivo

Apoiar um jogador de ténis amador de competição em três momentos:

1. **Antes e no início do encontro** — avaliar o adversário e obter um plano de
   jogo concreto, com o que testar nos primeiros jogos.
2. **Durante o encontro** — registar o marcador e validar ou corrigir o plano
   com base no que está a acontecer.
3. **Depois** — acumular histórico por adversário, por piso e por competição, e
   aprender o que funciona.

O que distingue a aplicação de um simples registo de resultados é o **ciclo
fechado**: o plano é uma hipótese, é avaliado em campo, e essa avaliação
influencia o plano seguinte contra o mesmo adversário.

## 2. Utilizador

Um único utilizador, o próprio jogador. Não há contas partilhadas, papéis nem
colaboração. Os dados são privados.

Contexto de utilização: telemóvel, ao ar livre, entre pontos, com uma mão,
frequentemente sem rede.

## 3. Requisitos funcionais

Estado: **✅ implementado** · **◐ parcial** · **○ não implementado**

### 3.1 Avaliação do adversário

| # | Requisito | Estado |
| --- | --- | --- |
| RF-01 | Avaliar nove características do adversário em escalas de três níveis: direita, esquerda, serviço, resposta, deslocação lateral, entrada no campo, rede, consistência, estilo. | ✅ |
| RF-02 | Avaliar com um toque, em controlo segmentado, sem menus. **(M)** | ✅ |
| RF-03 | Registar as bolas que o incomodam (seleção múltipla): alta, baixa, rápida, lenta, profunda, curta, com ângulo. | ✅ |
| RF-04 | Registar observações em texto livre sobre o adversário. | ✅ |
| RF-05 | Avaliar sem criar encontro, para preparação antecipada. | ✅ |
| RF-05b | Criar um adversário sem encontro marcado, avaliá-lo com antecedência e guardar essa ficha. Acessível tanto na Tática como no Histórico. | ✅ |
| RF-05c | Criar o encontro a partir da ficha de um adversário, com o nome já preenchido. | ✅ |
| RF-05d | Gravar a avaliação explicitamente, com dois caminhos: gravar e avançar para encontro, ou gravar sem encontro. | ✅ |
| RF-06 | Ao criar um encontro contra um adversário já conhecido, carregar o perfil do encontro anterior; na falta dele, o da ficha do adversário. | ✅ |
| RF-06b | O perfil carregado fica assinalado como por confirmar, com ação explícita para confirmar ou corrigir em campo. | ✅ |
| RF-07 | Indicar quantas características estão avaliadas e distinguir plano provisório de plano completo. | ✅ |
| RF-08 | Registar a mão dominante e ajustar a geometria das recomendações de serviço e direção. | ✅ |
| RF-09 | Distinguir deslocação lateral de entrada no campo, acionando táticas diferentes. | ✅ |

### 3.2 Plano de jogo

| # | Requisito | Estado |
| --- | --- | --- |
| RF-10 | Produzir um plano ordenado com três prioridades táticas. **(M)** | ✅ |
| RF-11 | Cada prioridade apresenta título, intenção e indicações concretas de execução. **(M)** | ✅ |
| RF-12 | Justificar cada prioridade com a condição que a acionou. | ✅ |
| RF-13 | Nunca recomendar duas táticas incompatíveis em simultâneo. | ✅ |
| RF-14 | Excluir do plano as táticas que dependem de competências próprias avaliadas como baixas, indicando o motivo. | ✅ |
| RF-15 | Apresentar avisos do que evitar, derivados dos pontos fortes do adversário. | ✅ |
| RF-16 | Recomendar posicionamento base adequado ao perfil. | ✅ |
| RF-17 | Ajustar prioridades ao piso e às condições de jogo. | ✅ |
| RF-18 | Mostrar as alternativas em espera e as regras não aplicáveis, a pedido. | ✅ |
| RF-18b | Cada padrão apresenta as suas contraindicações: quando não o usar. | ✅ |
| RF-19 | Apresentar as regras de base do jogador, independentes do adversário. | ✅ |

### 3.3 Testes nos primeiros jogos

| # | Requisito | Estado |
| --- | --- | --- |
| RF-20 | Gerar uma lista de verificação de testes a fazer nos primeiros três jogos, derivada do plano. **(M)** | ✅ |
| RF-21 | Marcar cada teste como feito. **(M)** | ✅ |
| RF-22 | Registar em texto livre como se estão a ganhar e a perder pontos. | ✅ |

### 3.4 Registo do encontro

| # | Requisito | Estado |
| --- | --- | --- |
| RF-30 | Criar um encontro com competição (obrigatória), adversário, data, hora, piso, condições e formato. | ✅ |
| RF-31 | Suportar os formatos: 1 set, melhor de 3, melhor de 5, pro set até 9 jogos (tie-break a 10 pontos, jogado a 8-8) e treino. | ✅ |
| RF-31b | No melhor de 3 e no melhor de 5, escolher se o último set é um set normal ou um super tie-break a 10 pontos que o substitui. | ✅ |
| RF-32 | Registar o marcador **jogo a jogo**. É o modo predefinido e o único necessário. | ✅ |
| RF-33 | Registar ponto a ponto com 0/15/30/40, iguais e vantagem, como modo opcional. **(M)** | ✅ |
| RF-33b | No registo ao jogo, mostrar o set em curso em destaque e avisar quem serve para o set ou para o encontro. | ✅ |
| RF-34 | Gerir tie-break a 7 e super tie-break a 10 no set decisivo. | ✅ |
| RF-35 | Indicar quem serve e alternar o serviço automaticamente. **(N)** | ✅ |
| RF-36 | Anunciar break point, set point e match point. **(N)** | ✅ |
| RF-37 | Desfazer o último registo, sem limite de passos. | ✅ |
| RF-38 | Introduzir um set já terminado, com validação do resultado. | ✅ |
| RF-39 | Mostrar a evolução do marcador jogo a jogo. **(M)** | ✅ |
| RF-40 | Mostrar lembretes táticos durante o encontro. **(M)** | ✅ |
| RF-41 | Editar o contexto de um encontro em curso. | ✅ |
| RF-42 | Cancelar um encontro em curso, com confirmação. | ✅ |
| RF-43 | Terminar o encontro; se o formato não estiver concluído, pedir o resultado. | ✅ |
| RF-44 | Registar notas e a estratégia efetivamente utilizada. | ✅ |
| RF-45 | Classificar cada ponto (winner, erro forçado, erro não forçado, ace, dupla falta) e registar 1.º/2.º serviço, no modo ponto a ponto. **(N)** | ✅ |
| RF-46 | Registar como terminou o encontro: fim normal, desistência de qualquer dos jogadores, falta de comparência ou interrupção. | ✅ |
| RF-47 | O marcador, a estratégia atual, o próximo servidor, a evolução e a revisão tática no mesmo ecrã. | ✅ |

### 3.5 Revisão durante o encontro

| # | Requisito | Estado |
| --- | --- | --- |
| RF-50 | Avaliar cada tática do plano como eficaz, inconclusiva ou ineficaz. | ✅ |
| RF-51 | Uma tática marcada como ineficaz sai do plano até ao fim do encontro. | ✅ |
| RF-52 | Uma tática marcada como eficaz é consolidada no topo do plano. | ✅ |
| RF-53 | Declarar se o plano está a funcionar e qual a principal dificuldade. | ✅ |
| RF-54 | Produzir uma decisão concreta a partir da dificuldade declarada, dando precedência à causa sobre a eficácia percebida. | ✅ |
| RF-55 | Registar o histórico de decisões com o marcador do momento. | ✅ |
| RF-56 | Comentar o momento do encontro: séries de três jogos, pontos importantes, primeiro set perdido. | ✅ |
| RF-57 | Apresentar um sinal automático de eficácia, calculado pelo saldo de jogos desde a adoção da tática. **(N)** | ✅ |

### 3.6 Memória e aprendizagem

| # | Requisito | Estado |
| --- | --- | --- |
| RF-60 | Guardar as avaliações de eficácia por adversário e usá-las no plano seguinte. | ✅ |
| RF-61 | Ponderar as avaliações por recência. **(N)** | ✅ |
| RF-62 | Exigir várias observações antes de a memória pesar a 100%. **(N)** | ✅ |
| RF-63 | Usar também a memória global, com peso reduzido. **(N)** | ✅ |
| RF-64 | Mostrar no plano quantas vezes cada tática foi eficaz e ineficaz contra este adversário. | ✅ |
| RF-65 | Cruzar eficácia com piso. **(N)** | ○ |
| RF-66 | Distinguir observação isolada de tendência recorrente na apresentação da memória. | ✅ |

### 3.7 Desempenho

| # | Requisito | Estado |
| --- | --- | --- |
| RF-70 | Indicadores globais: encontros, vitórias, derrotas, taxa de vitória, saldo de jogos. | ✅ |
| RF-71 | Indicadores competitivos: últimos 10, série atual, reviravoltas, derrotas após ganhar o primeiro set, tie-breaks, sets decisivos. | ✅ |
| RF-72 | Evolução da taxa de vitória ao longo do tempo. | ✅ |
| RF-73 | Desempenho por piso, por estilo de adversário, por condições, por horário e por competição. | ✅ |
| RF-74 | Padrões detetados automaticamente, apenas quando há dados que os sustentem. **(M)** | ✅ |
| RF-75 | Eficácia histórica de cada tática. **(N)** | ✅ |
| RF-75b | Análise de jogos: serviços mantidos, breaks conseguidos e sofridos, derivados do registo ao jogo. | ✅ |
| RF-75c | Análise de pontos (pontos ao serviço e na resposta, 1.º/2.º serviço, winners e erros), quando existir registo ponto a ponto. | ✅ |
| RF-76 | Filtrar todos os indicadores por competição, piso e período, de forma global à vista. | ✅ |
| RF-77 | Média móvel da taxa de vitória sobreposta à série acumulada. | ✅ |
| RF-78 | Recuperação após perder o primeiro set e gestão da vantagem depois de o ganhar, medidas em separado. | ✅ |

### 3.8 Histórico e adversários

| # | Requisito | Estado |
| --- | --- | --- |
| RF-80 | Lista de encontros com adversário, data, piso, resultado e marcador. **(M)** | ✅ |
| RF-81 | Filtros rápidos por piso, condições, vitórias e derrotas. **(M)** | ✅ |
| RF-82 | Pesquisa por adversário e filtro por competição. | ✅ |
| RF-83 | Detalhe de um encontro: marcador, perfil, eficácia, decisões, evolução, notas. | ✅ |
| RF-84 | Editar qualquer encontro, incluindo o marcador e o perfil do adversário. | ✅ |
| RF-85 | Eliminar um encontro, com confirmação. | ✅ |
| RF-86 | Separador de adversários, com confronto direto e perfil. **(M)** | ✅ |
| RF-86b | Eliminar um adversário, avisando quantos encontros desaparecem com ele. | ✅ |
| RF-87 | Cartão de confronto direto em destaque. **(M)** | ✅ |

### 3.9 Competições

| # | Requisito | Estado |
| --- | --- | --- |
| RF-90 | Competição obrigatória em cada encontro. | ✅ |
| RF-91 | Quatro competições pré-definidas. | ✅ |
| RF-92 | Criar uma competição sem sair do formulário de novo encontro. | ✅ |
| RF-93 | Rejeitar nomes repetidos, ignorando maiúsculas, acentos e espaços redundantes. | ✅ |
| RF-94 | Renomear uma competição, atualizando os encontros já registados. | ✅ |
| RF-95 | Arquivar e reativar competições; as arquivadas continuam no histórico. | ✅ |

### 3.10 Perfil próprio e preferências

| # | Requisito | Estado |
| --- | --- | --- |
| RF-100 | Avaliar onze competências próprias em três níveis. | ✅ |
| RF-101 | O perfil próprio condiciona a exequibilidade das táticas. | ✅ |
| RF-102 | Escolher entre registo jogo a jogo (predefinido) e ponto a ponto. **(N)** | ✅ |
| RF-103 | Ligar ou desligar as etiquetas por ponto e o registo de 1.º/2.º serviço. **(N)** | ✅ |
| RF-104 | Escolher o tema: automático, claro ou escuro. **(N)** | ✅ |
| RF-105 | Definir o nome a mostrar no marcador. **(N)** | ✅ |
| RF-106 | Carregar uma temporada de demonstração sem tocar nos dados reais, com os encontros fictícios marcados e removíveis sozinhos. | ✅ |

### 3.11 Dados

| # | Requisito | Estado |
| --- | --- | --- |
| RF-110 | Exportar uma cópia integral em JSON. | ✅ |
| RF-111 | Exportar o histórico em CSV, incluindo competição e eficácia. | ✅ |
| RF-112 | Restaurar uma cópia JSON, com validação detalhada por registo e confirmação que resume o que vai ser importado. | ✅ |
| RF-113 | Ler automaticamente os dados da versão 1.1 existentes no mesmo navegador. | ✅ |
| RF-114 | Modo online opcional, privado, com sincronização entre dispositivos. | ✅ |
| RF-114b | Ligar a sincronização a partir da aplicação, sem editar código nem publicar de novo. | ✅ |
| RF-114c | No primeiro acesso de um dispositivo, nunca descartar dados em silêncio: enviar, receber ou perguntar. | ✅ |
| RF-115 | Nunca sobrescrever em silêncio alterações feitas noutro dispositivo. | ✅ |
| RF-116 | Renovação automática da sessão online, sem pedir credenciais em cada abertura. | ✅ |
| RF-117 | Junção automática dos dados de vários dispositivos, sem descartar encontros. | ✅ |

## 4. Requisitos não funcionais

| # | Requisito | Estado |
| --- | --- | --- |
| RNF-01 | Funcionar num telemóvel, orientação vertical, com uma mão, sem sobreposição de rótulos nem de campos em ecrãs estreitos. | ✅ |
| RNF-02 | Alvos de toque com pelo menos 44 px. | ✅ |
| RNF-03 | Funcionar sem rede durante um encontro. | ✅ (service worker + localStorage) |
| RNF-04 | Instalável no ecrã principal. | ✅ |
| RNF-05 | Nenhuma gravação perdida por fecho inesperado da aplicação. | ✅ |
| RNF-06 | Nenhuma dependência de execução de terceiros. | ✅ |
| RNF-07 | Publicável como site estático, sem passo de construção. | ✅ |
| RNF-08 | Interface integralmente em português de Portugal. | ✅ |
| RNF-09 | Contraste e navegação por teclado adequados; estados anunciados a leitores de ecrã. | ◐ — focos visíveis, `aria-pressed`, `role="status"`; sem auditoria formal |
| RNF-10 | Tema claro e escuro. | ✅ |
| RNF-11 | Lógica de domínio verificável sem navegador. | ✅ (`npm run check`) |
| RNF-12 | Dados privados; nenhuma telemetria, nenhum pedido a terceiros. | ✅ |

## 5. Regras de negócio

| # | Regra |
| --- | --- |
| RN-01 | Os únicos resultados de set possíveis são 6:0 a 6:4, 7:5 e 7:6. No pro set, 9:0 a 9:7 e 9:8. Resultados como 7:0, 8:3 ou 10:8 são recusados. |
| RN-02 | O tie-break joga-se a 7 pontos com dois de diferença. Um super tie-break a decidir o encontro joga-se a 10, substitui o último set e regista-se como 1-0 em jogos. |
| RN-03 | O serviço alterna a cada jogo; no tie-break, um ponto e depois de dois em dois. Um jogo ganho por quem recebe é um break; por quem serve, um serviço mantido. |
| RN-04 | Só existe um encontro em curso de cada vez. |
| RN-05 | Um encontro só entra no histórico quando é terminado. |
| RN-06 | A competição é obrigatória; nomes únicos ignorando maiúsculas, acentos e espaços. |
| RN-07 | Uma característica por avaliar nunca é inferida: a regra que depende dela não é acionada. |
| RN-08 | Uma competência própria por avaliar conta como exequível. |
| RN-09 | Uma tática marcada como ineficaz hoje não volta a ser sugerida neste encontro. |
| RN-10 | Alterar o marcador na edição descarta a sequência ponto a ponto, para não guardar uma evolução falsa. |
| RN-11 | No modo online, uma gravação é recusada se a versão em base não for a que a sessão leu. |
| RN-12 | O resultado nunca é escolhido à mão: decorre do marcador e, se o formato não foi cumprido, do motivo de fim. Sem desistência nem falta de comparência, um encontro incompleto é inconclusivo. |
| RN-13 | Cada adversário tem um identificador permanente. Renomeá-lo não parte o histórico nem a memória de eficácia. |
| RN-14 | Encontros de demonstração ficam marcados e nunca se misturam com os reais: podem ser removidos sem afetar o restante histórico. |

## 6. Interface — requisitos de orientação gráfica

Derivados dos mockups em `docs/mockups/`.

| # | Requisito | Estado |
| --- | --- | --- |
| RI-01 | Cabeçalho verde escuro com título em destaque e itálico de ênfase. Os mockups usavam serifa; por pedido, passou a uma sans de display do sistema, mais contemporânea. | ✅ |
| RI-02 | Fundo creme, cartões brancos com cantos arredondados. | ✅ |
| RI-03 | Lima para destaque positivo, terracota para o adversário e para a derrota. | ✅ |
| RI-04 | Barra de separadores inferior com quatro áreas: Dashboard, Tática, Encontro, Histórico. | ✅ |
| RI-05 | Configuração acessível por ícone no cabeçalho. | ✅ |
| RI-06 | Avaliação em linhas com ícone e controlo segmentado. | ✅ |
| RI-07 | Plano de jogo com cabeçalho terracota e prioridades numeradas. | ✅ |
| RI-08 | Marcador em grelha por set, com o jogo atual em destaque sobre fundo verde. | ✅ |
| RI-09 | Faixa de contexto no cabeçalho do encontro: data, piso, condições. | ✅ |
| RI-10 | Histórico com alternador Jogos/Adversários e filtros em pílulas. | ✅ |
| RI-11 | Cartão de confronto direto sobre fundo verde escuro. | ✅ |

## 7. Fora de âmbito

- Múltiplos utilizadores, treinadores ou partilha de dados.
- Pares (doubles).
- Importação automática de resultados de federações ou plataformas de torneios.
- Vídeo, sensores ou qualquer captura automática.
- Modelos estatísticos treinados; o motor é heurístico e explicável por desenho.
- Notificações, calendário, inscrições em torneios.

## 8. Limites assumidos

- As prioridades de base do motor são julgamento, não calibração.
- O sinal automático de eficácia usa jogos, não pontos.
- Na sincronização, quando o mesmo encontro é editado em dois dispositivos
  antes de comunicarem, fica a versão que está na conta.
- Não está prevista utilização simultânea em dois dispositivos.

## 9. Decisões tomadas sobre pontos não fechados pela auditoria

| Ponto | Decisão | Razão |
| --- | --- | --- |
| Número de prioridades no plano | Fixado em três | É o que os mockups mostram e o que se consegue reter entre pontos. Alterável num argumento de `buildPlan`. |
| Classificação de pontos | Etiquetas opcionais, desligadas por omissão | O registo ponto a ponto já suporta break points e tie-breaks; etiquetar cada ponto custa tempo em campo e só compensa a quem o quiser. Falta o painel de análise que as explore. |
| Pares (doubles) | Fora de âmbito | Nada na auditoria o pede e o motor assume um adversário. |
| Condições meteorológicas | Apenas outdoor/coberto | Vento e luz teriam efeito tático real, mas exigem registo manual a cada encontro. Fica assinalado como extensão. |
| Objetivos por temporada | Não implementado | Não consta da auditoria. |
| Exportação | JSON e CSV | PDF por encontro não consta da auditoria. |
| Ferramenta de construção | Nenhuma | Ver ARCHITECTURE.md, secção 2. |

## 10. O que a auditoria pede e ainda não está feito

| Ponto | Estado | Nota |
| --- | --- | --- |
| Painel de análise | Feito | Serviços mantidos e breaks a partir do registo ao jogo; pontos, 1.º/2.º serviço e winners/erros quando o registo ponto a ponto estiver ligado. |
| Eficácia tática cruzada com piso (RF-65) | Por fazer | A memória cruza tática e adversário. Cruzar com piso exige mais volume de encontros para ter significado. |
| Auditoria formal de acessibilidade (RNF-09) | Por fazer | Focos visíveis, `aria-pressed` e regiões de estado estão implementados; falta validação com leitor de ecrã. |
