# CHANGELOG

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).
Versões segundo [SemVer](https://semver.org/lang/pt-BR/).

---

## [2.10.0] — 2026-12-05

### Corrigido

- **A 6-6 não havia forma de registar o tie-break.** Com o registo ao jogo, o
  botão "Jogo meu" saltava de 6-6 para 7-6 sem passar pelo tie-break: o motor
  somava um jogo e dava o set por ganho. Agora, assim que o set chega a 6-6, os
  botões passam a "Ponto meu" e "Ponto dele" e o tie-break conta-se ponto a
  ponto, voltando aos jogos quando o set fecha.
- **O super tie-break decisivo contava jogos em vez de pontos.** Num melhor de
  3 ou de 5 com set decisivo em super tie-break, o registo ao jogo acumulava
  "jogos" até 6-2 e fechava o encontro a meio do tie-break. O super tie-break
  passa a contar sempre pontos, até 10 com dois de diferença.
- **A edição de um resultado guardado recusava marcadores com tie-break.**
  "6:3; 6:7(5); 4:10" era rejeitado: o campo só lia jogos, sem parêntesis nem
  pontos de super tie-break, e separava apenas por vírgulas. Passa a aceitar
  `6:4`, `7:6(5)` — os pontos de quem perdeu o tie-break entre parêntesis — e,
  no set decisivo em super tie-break, os pontos (`10:8`), com vírgula ou ponto
  e vírgula a separar. O campo abre já preenchido nesta notação.

### Acrescentado

- **Introduzir set aceita o tie-break.** O diálogo passou de duas caixas de
  jogos a um único campo na notação de sempre, com o super tie-break decisivo
  pedido em pontos.
- **Sequências de sets impossíveis são recusadas.** Um terceiro set depois de
  um 2-0 num melhor de 3 deixa de ser aceite, com a explicação do que está
  errado em vez de um erro genérico de formato.
- Sete verificações novas em `npm run check`, agora 83: tie-break no registo ao
  jogo, super tie-break que não fecha aos seis pontos, leitura e escrita de
  marcadores, e validação da sequência de sets.

---

## [2.9.1] — 2026-12-01

### Corrigido

- **Os blocos de cada vista estavam encostados uns aos outros.** Era esta a
  falta de espaçamento relatada três vezes, e as correções anteriores não lhe
  tocaram: mexeram no interior dos cartões, nas grelhas e no `.stack`, mas os
  cartões e grelhas de topo de cada vista não são um `.stack` e nenhum traz
  margem própria. Medido: **catorze blocos no painel de desempenho, todos com
  0px entre si**. Passa a haver 24px entre blocos em todas as vistas, com as
  margens inline que competiam com essa regra removidas.

---

## [2.9.0] — 2026-12-01

### Corrigido

- **A parede de caixas nas escalas de avaliação.** Cada escala era um
  retângulo cheio de 44px, dez seguidos com 17px entre eles: lidos em
  conjunto pareciam colados. A correção não foi mais espaçamento — foi tirar
  a caixa. As opções passam a ser texto e só a escolhida ganha forma.
  Medido antes de mudar, em vez de adivinhado.
- **O computador tinha menos respiro do que o telemóvel.** O aumento de
  espaçamento da versão anterior só se aplicava abaixo de 560px; o cartão
  ficava com 16px de preenchimento no ecrã grande contra 20px no pequeno.
  Passa a 20px em todas as larguras, com mais espaço entre cartões, entre
  campos e dentro de cada linha de avaliação.

### Adicionado

- **Eliminar adversários**, no Histórico → Adversários. Um adversário com
  encontros seria recriado a partir deles ao recarregar, por isso a
  confirmação diz quantos encontros vão também desaparecer, e o botão
  nomeia-os.

---

## [2.8.0] — 2026-12-01

### Alterado

- **Tipografia dos títulos.** Deixa de ser serifa e passa a usar o corte de
  display da sans do sistema, com peso 800 e aperto negativo. Continua sem
  descarregar nada, pelo que o arranque e o modo offline não mudam.
- **Escalas de avaliação com alinhamento consistente.** O alinhamento era
  decidido em JavaScript pelo comprimento do rótulo, o que punha «Mão
  dominante» e «Deslocação lateral» por baixo do rótulo enquanto «Direita» e
  «Rede» ficavam ao lado — na mesma lista. Passa a ser decidido só pela
  largura do ecrã: todas em linha acima de 560px, todas empilhadas abaixo.

### Adicionado

- **Dois botões para gravar uma avaliação**, no fim da Tática: *Gravar e
  avançar para encontro* e *Gravar sem encontro*. Numa avaliação avulsa
  pedem o nome do adversário; com uma ficha escolhida confirmam e seguem.
  Ficam desativados até haver alguma coisa avaliada.

---

## [2.7.0] — 2026-12-01

### Corrigido

- **Vários diálogos fechavam sem fazer nada.** Faziam o seu trabalho no
  evento `close` do elemento `<dialog>`, que em alguns navegadores não chega
  a disparar — nem ao submeter um `<form method="dialog">`, nem com
  `dialog.close()`. A promessa ficava pendente para sempre e a ação nunca
  acontecia, sem erro nem aviso. Afetava criar um adversário, criar e
  renomear competições, introduzir um set, editar o encontro em curso,
  terminar o encontro e **todas as confirmações de ações destrutivas**:
  eliminar um encontro, cancelar o encontro em curso, restaurar uma cópia,
  carregar ou remover a demonstração, apagar o histórico, terminar sessão e
  desligar a sincronização.
- O trabalho passa a ser feito no próprio clique ou na submissão, que são
  determinísticos. O `close` serve apenas para limpar.

### Adicionado

- `openFormDialog` em `core/dom.js`: um único diálogo com formulário,
  validação e mensagem de erro, partilhado pelos seis que existiam
  duplicados. Erros de validação mantêm a caixa aberta em vez de a fechar.
- **Guardar uma avaliação avulsa numa ficha.** Avaliando sem adversário
  escolhido, aparece um botão para a gravar numa ficha nova — antes
  perdia-se ao sair, e nada o dizia. Com um adversário escolhido, a Tática
  passa a indicar que guarda sozinho e que não há botão de gravar.

---

## [2.6.0] — 2026-12-01

### Corrigido

- **A aplicação pedia a palavra-passe em cada abertura.** A sessão só existia
  em memória. Passa a ser guardada no dispositivo e renovada com o token de
  renovação do Supabase, como faz a biblioteca oficial. Abre-se a aplicação e
  entra-se direto; só volta a pedir credenciais se a sessão for revogada ou
  expirar de vez. Terminar sessão apaga-a.
- **A pergunta «que dados ficam?» aparecia em todas as sessões.** Era uma
  escolha entre dois lados, e repeti-la a cada entrada não protegia nada —
  só estorvava.

### Alterado

- **Os dados dos dispositivos passam a juntar-se em vez de competir.** Os
  encontros são unidos pelo identificador, pelo que um encontro gravado sem
  rede num aparelho sobrevive a uma sessão noutro. Adversários e competições
  são unidos por nome, sem duplicar. Quando o mesmo encontro existe dos dois
  lados, fica o da conta. O encontro em curso fica no aparelho onde está a
  ser jogado.

---

## [2.5.1] — 2026-12-01

### Corrigido

- **As listas pendentes não abriam no telemóvel.** Um clique num `<select>`
  subia até ao despachante de ações, que corria o handler do próprio campo e
  redesenhava a vista — o elemento era substituído antes de a lista chegar a
  abrir. Cliques em campos de formulário deixam de ser tratados como ações;
  continuam a ser tratados no evento `change`, como sempre foram.
- **Campos colados uns aos outros no telemóvel.** Com tudo empilhado numa
  coluna, o espaçamento pensado para ecrã largo ficava apertado. Em ecrãs
  estreitos aumenta o espaço entre campos, entre cartões e à volta dos
  rótulos. Faltava também espaço entre um campo e a grelha seguinte, em
  qualquer tamanho de ecrã.
- **Editar um encontro guardado parecia não funcionar.** Ao tocar num
  encontro no fundo da lista, o painel de detalhe abria no topo da página e
  nada parecia acontecer. O painel passa a ser trazido à vista, e o botão diz
  agora «Editar resultado».

### Alterado

- O formulário de edição mostra o resultado atual e explica que ele sai do
  marcador e do motivo de fim: para corrigir uma vitória ou uma derrota,
  corrigem-se os sets.

---

## [2.5.0] — 2026-12-01

Sincronização entre dispositivos, configurável sem tocar no código.

### Adicionado

- **Ligar a sincronização a partir da aplicação.** Em Configuração passa a
  haver um campo para o URL e a chave pública do projeto Supabase. Fica
  guardado no dispositivo, não no repositório — o que importa agora que o
  repositório é público — e dispensa publicar de novo para ligar um
  dispositivo. O `config.js` continua a funcionar e tem menor precedência.
- Validação da configuração: recusa um URL que não seja de um projeto
  Supabase e recusa chaves secretas (`service_role`, `sb_secret_…`).
- **Desligar neste dispositivo**, que volta ao modo local sem tocar nos dados
  da conta, e um botão para continuar sem sincronizar no ecrã de acesso.

### Corrigido

- **O primeiro login podia fazer desaparecer os encontros do dispositivo.**
  A sessão substituía sempre o estado local pelo da conta, mesmo quando a
  conta estava vazia. Agora: conta vazia recebe os dados locais; dispositivo
  vazio recebe os da conta; e com dados dos dois lados a aplicação pergunta
  qual fica, mostrando quantos encontros há em cada um.

---

## [2.4.0] — 2026-12-01

Segunda ronda a partir de uso real.

### Corrigido

- **Data e hora continuavam sobrepostas no telemóvel.** A correção anterior
  deixava os dois campos a partilhar a linha e dependia de o iOS respeitar a
  largura pedida. Abaixo de 560px cada campo passa a ocupar uma linha
  inteira, o que não depende do comportamento do navegador.
- **A criação de adversários sem encontro estava escondida** no Histórico.
  Passa a haver um seletor «Quem estás a avaliar» no topo da Tática, onde se
  escolhe um adversário guardado ou se cria um novo — e a avaliação fica
  guardada na ficha dele.

### Alterado

- **O super tie-break passou a ser uma opção de set decisivo**, em vez de um
  formato à parte. Aplica-se ao melhor de 3 e ao melhor de 5, e substitui
  mesmo o último set: começa já em tie-break a 10 pontos, sem se jogarem
  jogos, e vale um set. No marcador aparece como `[10–8]`.
- O set decisivo escolhe-se no formulário do encontro e pode ser corrigido na
  edição. Encontros gravados no formato antigo são convertidos.

As verificações automáticas passaram de 68 para 72.

---

## [2.3.0] — 2026-11-30

Primeira ronda de correções a partir de uso real no telemóvel, com a
aplicação já publicada.

### Corrigido

- **Rótulos tapados pelas escalas no telemóvel.** Num ecrã estreito, o
  controlo segmentado passava por cima do rótulo — «Consistência» aparecia
  cortado. Abaixo de 560px as escalas passam a ocupar a largura toda, com o
  rótulo por cima.
- **Campos de data e hora sobrepostos.** O iOS dá largura intrínseca a esses
  campos e eles transbordavam da coluna. Itens de grelha e campos de
  formulário passam a poder encolher (`min-width: 0`).
- **Etiquetas de seleção múltipla cortadas na margem.** As bolas que
  incomodam o adversário mudam de linha em vez de saírem do ecrã.

### Alterado

- **Pro set passa a ser até 9 jogos**, com tie-break até 10 pontos jogado a
  8-8: o set termina 9-8 e nunca passa dos 9 jogos. A validação de resultados
  acompanha, e encontros gravados com o formato antigo são convertidos.

### Adicionado

- **Adversários sem encontro marcado.** No Histórico → Adversários pode
  criar-se um adversário e avaliá-lo com antecedência. Essa ficha é o ponto
  de partida do plano quando o encontro for marcado, e o botão «Criar
  encontro» abre o formulário com o nome preenchido.
- A precedência do perfil num encontro novo passa a ser: último encontro,
  depois a ficha do adversário, depois o rascunho avulso. O aviso de
  confirmação distingue as duas origens.

As verificações automáticas passaram de 65 para 68.

---

## [2.2.0] — 2026-11-30

O registo em competição passa a ser ao jogo, não ao ponto, e a análise
acompanha essa escolha.

### Alterado

- **Registo ao jogo é o modo predefinido.** Um toque por jogo. O marcador em
  destaque mostra o set em curso em vez do marcador do jogo, e avisa quando
  alguém está a servir para o set ou para o encontro.
- O registo ponto a ponto passa a modo opcional, com as etiquetas por ponto e
  o registo de 1.º/2.º serviço desligados por omissão.
- Os dados de demonstração passam a ser registados jogo a jogo, com os
  serviços mantidos distribuídos de forma plausível.

### Adicionado

- **Melhor de 5 sets.** Formatos disponíveis: 1 set, melhor de 3, melhor de 3
  com super tie-break, melhor de 5, pro set de 8 jogos e treino.
- **Análise de jogos**, no painel de desempenho e no detalhe de cada
  encontro: serviços mantidos, breaks conseguidos, breaks sofridos e jogos
  ganhos, tudo derivado do registo ao jogo, sem precisar de pontos.
- **Análise de pontos** para quem usar o registo ponto a ponto: pontos ao
  serviço e na resposta, percentagem de 1.º serviço, pontos ganhos em cada
  serviço, winners, erros forçados e não forçados, aces e duplas faltas.
- Registo opcional de 1.º ou 2.º serviço: um toque apenas quando o primeiro
  serviço falha.

As verificações automáticas passaram de 55 para 63.

---

## [2.1.0] — 2026-11-30

Resposta ponto por ponto à auditoria do protótipo *Tennis IQ Tactical
Edition*. O mapa completo das dez prioridades está em
[REQUIREMENTS.md](REQUIREMENTS.md), secção 0.

### Corrigido

- **Resultados de set impossíveis eram aceites.** A validação verificava
  apenas «seis jogos com dois de diferença», pelo que 7:0 ou 8:3 passavam na
  introdução manual e na edição. Passa a aceitar só os resultados que um set
  pode realmente ter: 6:0 a 6:4, 7:5 e 7:6, e os equivalentes deslocados no
  pro set. O erro indica o resultado recusado.
- **Resultado podia divergir do marcador.** O resultado deixa de ser escolhido
  à mão: decorre do marcador e, quando o formato não foi cumprido, do motivo
  de fim. Sem desistência nem falta de comparência, um encontro incompleto é
  inconclusivo, ao terminar e ao editar.
- **Importação JSON aceitava quase tudo.** A validação passa a verificar cada
  registo — nome, data, resultado, identificadores repetidos, registo de
  pontos — e a confirmação resume o que vai ser importado antes de substituir.
- **Dados fictícios misturavam-se com os reais.** Os encontros de demonstração
  ficam marcados, aparecem assinalados em todas as listas, podem ser excluídos
  dos indicadores e removidos sozinhos. Carregar a demonstração deixou de
  apagar os encontros reais.
- **Renomear um adversário partia o histórico.** Cada adversário passa a ter um
  identificador permanente; o agrupamento e a memória de eficácia usam-no.

### Adicionado

- **Contraindicações por padrão tático.** Cada uma das 20 regras declara
  quando *não* deve ser usada, visível no plano em «Quando não usar». Cada
  padrão tem agora os sete campos pedidos na auditoria: identificador,
  descrição, condições de aplicação, contraindicações, requisitos técnicos
  próprios, teste de validação e recomendações de execução.
- **Mão dominante.** O motor inverte a geometria do serviço e da diagonal de
  trabalho para adversários canhotos, e emite um aviso específico.
- **Mobilidade em dois eixos.** Deslocação lateral e entrada no campo passam a
  ser avaliadas em separado e acionam táticas diferentes: a lateral abre
  ângulos, a frontal pede variação de profundidade e bola curta.
- **Confirmação do perfil herdado.** Um perfil carregado de um encontro
  anterior fica assinalado como por confirmar, com ação explícita para o
  validar ou corrigir durante o aquecimento.
- **Motivo de fim do encontro.** Fim normal, desistência de qualquer dos
  jogadores, falta de comparência ou interrupção, com o resultado a decorrer
  daí. O motivo aparece nas listas.
- **Encontro em curso num só ecrã.** Marcador, evolução, estratégia atual,
  próximo servidor e revisão tática deixaram de estar em vistas separadas.
- **Observação isolada ou tendência.** A memória distingue uma ou duas
  avaliações de um padrão consolidado, e di-lo no plano em vez de apresentar
  ambos com o mesmo peso.
- **Dashboard com filtros globais** de competição, piso e período, aplicados a
  todos os indicadores da vista.
- **Média móvel da taxa de vitória** sobreposta à série acumulada: a primeira
  diz onde se chegou, a segunda como se está agora.
- **Recuperação e gestão de vantagem** medidas em separado: o que acontece
  depois de perder o primeiro set e depois de o ganhar.

### Alterado

- A revisão tática passou para um módulo partilhado (`src/ui/views/review.js`),
  usado pelo ecrã do encontro e pelo da tática.
- As verificações automáticas passaram de 33 para 55 e cobrem agora validação
  de resultados, coerência, importação, identidade de adversários, geometria
  por mão dominante, contraindicações e os indicadores novos.
- A documentação passa a ser mantida contra o briefing de auditoria, com o
  mapa das dez prioridades e uma lista explícita do que falta.

---

## [2.0.0] — 2026-11-30

Reescrita completa. A aplicação passa de um ficheiro HTML único para um
projeto modular, publicável e documentado, com orientação gráfica alinhada
pelos mockups. O modelo de dados da versão 1.1 é migrado automaticamente.

### Adicionado

**Marcador**

- Registo ponto a ponto com 0/15/30/40, iguais e vantagem.
- Tie-break a 7 e super tie-break a 10 no set decisivo.
- Novos formatos: melhor de 3 com super tie-break e pro set de 8 jogos.
- Indicação de quem serve, com alternância automática por jogo e a regra
  correta dentro do tie-break.
- Aviso de break point, set point e match point no ponto seguinte.
- Cronologia do encontro jogo a jogo.
- Etiquetas opcionais por ponto: winner, erro forçado, erro não forçado, ace,
  dupla falta.
- Marcador como registo de eventos: desfazer passa a ser exato e deixam de
  poder existir marcadores impossíveis.

**Motor tático**

- Catálogo passa de 12 para 20 regras, organizadas em nove famílias, cada uma
  com intenção, indicações de execução e um teste concreto para os primeiros
  jogos.
- Condições de aplicação em vários níveis, em vez de um único acionador.
- Exequibilidade: uma tática que dependa de uma competência própria avaliada
  como baixa é excluída, com o motivo indicado.
- Incompatibilidades absolutas e parciais, resolvidas por prioridade.
- Diversidade: no máximo uma tática por família no plano.
- Modificadores por piso e por condições de jogo.
- Modificadores por momento do encontro: pontos importantes promovem as opções
  de baixo risco; três jogos perdidos promovem alternativas ainda por testar;
  o desgaste a partir do 16.º jogo entra no cálculo.
- Memória de eficácia ponderada por recência e por confiança, com memória
  global de peso reduzido.
- Sinal automático de eficácia a partir do saldo de jogos desde a adoção da
  tática, apresentado ao jogador sem ser aplicado automaticamente.
- Painel «Porquê este plano»: alternativas em espera, regras excluídas por
  incompatibilidade e regras não aplicáveis, com motivo.
- Sete avisos do que evitar, derivados dos pontos fortes do adversário e das
  próprias limitações.

**Avaliação e encontro**

- Nova característica do adversário: resposta.
- As bolas que o incomodam passam a ser seleção múltipla e inclui-se «com
  ângulo».
- Lista de verificação dos testes a fazer nos primeiros três jogos, gerada a
  partir do plano.
- Nova competência própria: resistência.
- Escolha de quem serve primeiro.

**Desempenho e histórico**

- Indicadores novos: saldo de jogos, tie-breaks ganhos, sets decisivos.
- Padrões detetados automaticamente, apresentados apenas quando os dados os
  sustentam.
- Eficácia histórica de cada tática.
- Separador de adversários com confronto direto em destaque.
- Filtros rápidos por piso, condições, vitórias e derrotas.

**Plataforma**

- Instalável no ecrã principal e funcional sem rede (service worker e
  manifesto).
- Tema claro, escuro e automático.
- Dados de demonstração: temporada fictícia de 24 encontros, carregável e
  removível a partir da Configuração.
- Preferências: nome no marcador, modo de registo, etiquetas por ponto, tema.
- Servidor de desenvolvimento sem dependências (`npm run dev`).
- Verificação automática do núcleo sem navegador (`npm run check`), com 33
  verificações, incluindo a garantia de que todas as regras táticas estão
  documentadas.
- Geração dos ícones da aplicação sem dependências
  (`node tools/make-icons.mjs`).
- Documentação permanente: README, REQUIREMENTS, ARCHITECTURE,
  TACTICAL_ENGINE, DEPLOYMENT e CHANGELOG.
- `vercel.json` com URLs limpos e cabeçalhos de segurança.

### Alterado

- Aplicação dividida em camadas: `core/`, `domain/`, `tactics/`, `ui/`. A
  lógica de domínio deixa de depender do DOM e passa a ser verificável em
  Node.
- Conhecimento de ténis separado da aritmética da decisão: as regras vivem num
  catálogo declarativo e o motor não contém conhecimento do jogo.
- Interface redesenhada segundo os mockups: cabeçalho verde com título em
  serifa, fundo creme, cartões, escalas em controlo segmentado, plano com
  cabeçalho terracota, barra de separadores inferior com quatro áreas.
- Navegação passa a usar rotas por fragmento, com suporte do botão «anterior».
- Sistema visual assente em variáveis CSS; nenhum componente escreve cores
  literais.
- Alvos de toque com um mínimo de 44 px.
- Diálogos próprios em vez de `alert`, `confirm` e `prompt`.
- Escalas próprias passam de rótulos por extenso para chaves estáveis, com
  migração automática.
- A eficácia declarada passa a guardar também o momento em que foi declarada.
- O ficheiro CSV exportado passa a incluir o formato e as avaliações de
  eficácia.
- A gravação local passa a acontecer também em modo online, para que um
  encontro em curso sobreviva a uma falha de rede.

### Corrigido

- Um set em curso com jogos registados deixa de ser perdido na conversão de
  dados antigos: passa a ser reconstruído como eventos.
- A validação de sets manuais passa a respeitar o formato escolhido, em vez de
  assumir sempre sets de 6 jogos.
- A sequência do encontro deixa de poder divergir do marcador apresentado,
  porque ambos são derivados da mesma fonte.
- Interpolação de HTML escapada por omissão em toda a interface.

### Migração a partir da 1.1

Automática e sem ação do utilizador. Se existirem dados da versão 1.1 no mesmo
navegador, são lidos da chave antiga de `localStorage` e convertidos: `opp` →
`opponent`, formato numérico → identificador, `sets`/`games` → registo de
eventos, `profile.ball` → `profile.balls`, eficácia em texto → objeto com
momento, e escalas próprias por extenso → chaves curtas. Uma cópia JSON
exportada pela versão 1.1 pode ser restaurada diretamente.

---

## [1.1.0] — 2025

Versão anterior, num ficheiro HTML único. Preservada em
`legacy/tennis-iq-v1.1.html`.

### Adicionado

- Competições: quatro pré-definidas, criação sem sair do formulário de novo
  encontro, renomeação com propagação aos encontros, arquivo e reativação,
  rejeição de nomes repetidos.
- Lista de competições pendentes no novo encontro e na edição.

---

## [1.0.0] — 2025

Primeira versão candidata a publicação.

### Adicionado

- Registo de encontros com marcador jogo a jogo e desfazer.
- Avaliação do adversário em sete características mais bola desconfortável.
- Recomendações táticas com 12 padrões e memória por adversário.
- Revisão tática durante o encontro.
- Painel de desempenho: taxa de vitória, piso, estilo, condições, horário.
- Histórico com filtros, edição e eliminação de encontros.
- Perfil próprio.
- Exportação JSON e CSV, restauro de cópia.
- Modo online opcional com Supabase e concorrência otimista.
