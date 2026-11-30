# REQUIREMENTS.md — Requisitos funcionais

> **Nota sobre a fonte dos requisitos.** O briefing funcional referido nas
> instruções não veio entre os ficheiros entregues (a pasta continha o ZIP da
> versão 1.1, o protótipo HTML anterior e três mockups). Este documento foi
> reconstruído a partir de: README da versão 1.1, leitura integral do código
> da versão 1.1, e os três mockups em `docs/mockups/`. Os requisitos marcados
> com **(M)** vêm dos mockups e não existiam no código anterior; os marcados
> com **(N)** são propostas novas assinaladas como tal.
>
> **Quando o briefing estiver disponível, este documento deve ser confrontado
> com ele e corrigido.** As divergências prováveis estão listadas na secção 9.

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
| RF-01 | Avaliar oito características do adversário em escalas de três níveis: direita, esquerda, serviço, resposta, mobilidade, rede, consistência, estilo. | ✅ |
| RF-02 | Avaliar com um toque, em controlo segmentado, sem menus. **(M)** | ✅ |
| RF-03 | Registar as bolas que o incomodam (seleção múltipla): alta, baixa, rápida, lenta, profunda, curta, com ângulo. | ✅ |
| RF-04 | Registar observações em texto livre sobre o adversário. | ✅ |
| RF-05 | Avaliar sem criar encontro, para preparação antecipada. | ✅ |
| RF-06 | Ao criar um encontro contra um adversário já conhecido, carregar automaticamente o perfil do encontro anterior. | ✅ |
| RF-07 | Indicar quantas características estão avaliadas e distinguir plano provisório de plano completo. | ✅ |
| RF-08 | Registar a mão do adversário (destro/canhoto) e ajustar os lados nas recomendações. **(N)** | ○ |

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
| RF-31 | Suportar os formatos: melhor de 3, melhor de 3 com super tie-break, 1 set, pro set de 8 jogos, treino. | ✅ |
| RF-32 | Registar o marcador ponto a ponto, com 0/15/30/40, iguais e vantagem. **(M)** | ✅ |
| RF-33 | Registar o marcador jogo a jogo, como alternativa configurável. | ✅ |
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
| RF-45 | Classificar cada ponto (winner, erro forçado, erro não forçado, ace, dupla falta), opcionalmente. **(N)** | ◐ — etiquetas registadas; sem painel de análise dedicado |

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

### 3.7 Desempenho

| # | Requisito | Estado |
| --- | --- | --- |
| RF-70 | Indicadores globais: encontros, vitórias, derrotas, taxa de vitória, saldo de jogos. | ✅ |
| RF-71 | Indicadores competitivos: últimos 10, série atual, reviravoltas, derrotas após ganhar o primeiro set, tie-breaks, sets decisivos. | ✅ |
| RF-72 | Evolução da taxa de vitória ao longo do tempo. | ✅ |
| RF-73 | Desempenho por piso, por estilo de adversário, por condições, por horário e por competição. | ✅ |
| RF-74 | Padrões detetados automaticamente, apenas quando há dados que os sustentem. **(M)** | ✅ |
| RF-75 | Eficácia histórica de cada tática. **(N)** | ✅ |
| RF-76 | Filtrar todos os indicadores por competição. | ✅ |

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
| RF-102 | Escolher entre registo ponto a ponto e jogo a jogo. **(N)** | ✅ |
| RF-103 | Ligar ou desligar as etiquetas por ponto. **(N)** | ✅ |
| RF-104 | Escolher o tema: automático, claro ou escuro. **(N)** | ✅ |
| RF-105 | Definir o nome a mostrar no marcador. **(N)** | ✅ |
| RF-106 | Carregar uma temporada de demonstração e limpar todos os dados. **(N)** | ✅ |

### 3.11 Dados

| # | Requisito | Estado |
| --- | --- | --- |
| RF-110 | Exportar uma cópia integral em JSON. | ✅ |
| RF-111 | Exportar o histórico em CSV, incluindo competição e eficácia. | ✅ |
| RF-112 | Restaurar uma cópia JSON, com validação e confirmação. | ✅ |
| RF-113 | Ler automaticamente os dados da versão 1.1 existentes no mesmo navegador. | ✅ |
| RF-114 | Modo online opcional, privado, com sincronização entre dispositivos. | ✅ |
| RF-115 | Nunca sobrescrever em silêncio alterações feitas noutro dispositivo. | ✅ |
| RF-116 | Renovação automática da sessão online. | ○ |
| RF-117 | Resolução assistida de conflitos de sincronização. | ○ |

## 4. Requisitos não funcionais

| # | Requisito | Estado |
| --- | --- | --- |
| RNF-01 | Funcionar num telemóvel, orientação vertical, com uma mão. | ✅ |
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
| RN-01 | Um set ganha-se com 6 jogos e dois de diferença, ou 7-6 por tie-break (8 e 9-8 no pro set). |
| RN-02 | O tie-break joga-se a 7 pontos com dois de diferença; o super tie-break do set decisivo, a 10. |
| RN-03 | O serviço alterna a cada jogo; no tie-break, um ponto e depois de dois em dois. |
| RN-04 | Só existe um encontro em curso de cada vez. |
| RN-05 | Um encontro só entra no histórico quando é terminado. |
| RN-06 | A competição é obrigatória; nomes únicos ignorando maiúsculas, acentos e espaços. |
| RN-07 | Uma característica por avaliar nunca é inferida: a regra que depende dela não é acionada. |
| RN-08 | Uma competência própria por avaliar conta como exequível. |
| RN-09 | Uma tática marcada como ineficaz hoje não volta a ser sugerida neste encontro. |
| RN-10 | Alterar o marcador na edição descarta a sequência ponto a ponto, para não guardar uma evolução falsa. |
| RN-11 | No modo online, uma gravação é recusada se a versão em base não for a que a sessão leu. |

## 6. Interface — requisitos de orientação gráfica

Derivados dos mockups em `docs/mockups/`.

| # | Requisito | Estado |
| --- | --- | --- |
| RI-01 | Cabeçalho verde escuro com título em serifa e itálico de destaque. | ✅ |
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
- A sincronização online não renova a sessão: é preciso autenticar outra vez
  depois de recarregar.
- Não está prevista utilização simultânea em dois dispositivos.

## 9. Questões em aberto para confronto com o briefing

1. **Classificação de pontos** — os mockups mostram apenas botões de jogo;
   o registo ponto a ponto com etiquetas foi inferido do marcador «40 – 30».
   Confirmar se se pretende análise de pontos (percentagem de primeiro
   serviço, winners por erro não forçado) e com que detalhe.
2. **Pares** — assumido fora de âmbito.
3. **Mão do adversário** — RF-08 não está implementado; confirmar se é
   requisito.
4. **Objetivos e metas** — nenhuma fonte menciona definição de objetivos por
   temporada; confirmar.
5. **Condições meteorológicas** — está registado outdoor/coberto, mas não
   vento, temperatura ou luz, que o motor poderia usar.
6. **Número de prioridades do plano** — fixado em três, como nos mockups.
   Confirmar se deve ser configurável.
7. **Exportação** — JSON e CSV. Confirmar se é esperado PDF ou relatório
   por encontro.
