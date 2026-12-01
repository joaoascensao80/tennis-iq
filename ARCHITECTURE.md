# ARCHITECTURE.md — Arquitetura

## 1. Visão geral

O Tennis IQ é uma aplicação web estática, sem processo de construção e sem
dependências de execução. O navegador carrega `index.html`, três folhas de
estilo e um grafo de módulos ES. Não há servidor próprio: em produção, a
Vercel serve os ficheiros tal como estão no repositório.

```
                       ┌──────────────────────┐
                       │     index.html       │  casca + tokens CSS
                       └──────────┬───────────┘
                                  │
                       ┌──────────▼───────────┐
                       │     src/main.js      │  arranque, tema, service worker
                       └──────────┬───────────┘
                                  │
          ┌───────────────────────▼────────────────────────┐
          │                 src/ui/app.js                  │
          │  cabeçalho · router · despacho de ações        │
          └───┬───────────────┬───────────────┬────────────┘
              │               │               │
      ┌───────▼─────┐ ┌───────▼──────┐ ┌──────▼────────┐
      │ ui/views/*  │ │ui/components │ │  ui/uistate   │
      └───────┬─────┘ └──────────────┘ └───────────────┘
              │ lê                     │ muta
  ┌───────────▼────────────┐   ┌───────▼──────────┐
  │   domain/ + tactics/   │   │   core/store.js  │
  │  lógica pura, testável │   │  estado + persistência
  └────────────────────────┘   └───────┬──────────┘
                                       │
                            ┌──────────▼──────────┐
                            │ localStorage        │
                            │ core/sync.js (opc.) │→ Supabase
                            └─────────────────────┘
```

## 1.1 A arquitetura proposta é a adequada?

A auditoria pedia confirmação de que uma aplicação web mobile-first, publicada
na Vercel a partir do GitHub e com Supabase para dados privados, é a escolha
certa. É, e por razões concretas:

- **Web antes de nativo.** O uso é entre pontos, num telemóvel, e a aplicação
  instala-se no ecrã principal e funciona sem rede. Uma aplicação nativa
  obrigaria a lojas, revisões e um canal de distribuição para um utilizador
  único, sem acrescentar nada que importe aqui.
- **Vercel.** O projeto é estático. A Vercel serve-o sem configuração, com
  HTTPS e pré-visualização por commit, e sem custo nesta escala.
- **GitHub.** Dá histórico, cópia fora do computador e o gatilho de publicação.
- **Supabase.** O requisito real é um sítio privado para um utilizador. Uma
  linha por utilizador com políticas RLS resolve isso com sete linhas de SQL, e
  a autenticação vem incluída. Servidor próprio seria desproporcionado.

A única divergência face ao proposto é não usar ferramenta de construção, pelas
razões da secção seguinte.

## 2. Porquê sem ferramenta de construção

A decisão é deliberada e tem consequências práticas:

- **A pasta do projeto está numa drive sincronizada (Google Drive).** Um
  `node_modules` com milhares de ficheiros seria sincronizado continuamente.
- **Publicar é copiar.** Na Vercel o projeto é importado como *Other*, sem
  comando de build e sem diretório de saída. Não há passo que possa falhar
  entre o que se testa e o que se publica.
- **Depurar é ler.** O que corre no navegador é exatamente o que está no
  repositório: sem mapas de origem, sem transpilação, sem versões empacotadas.
- **Zero manutenção de dependências.** Uma aplicação pessoal que tem de
  funcionar daqui a três anos não deve depender de uma árvore de pacotes.

O custo aceite: sem verificação de tipos em tempo de compilação (mitigada com
JSDoc e com `tools/check.mjs`) e sem *hot reload* (recarregar a página é
suficiente a esta escala).

**Consequência operacional:** módulos ES não carregam a partir de `file://`.
Para testar localmente é preciso servir a pasta por HTTP — `npm run dev`
arranca `serve.mjs`, um servidor de 80 linhas sem dependências.

## 3. Camadas

As dependências apontam sempre para dentro. `domain/` e `tactics/` não
conhecem o DOM; `ui/` não contém regras de negócio.

### `src/domain/` — modelo e regras do jogo

| Ficheiro | Responsabilidade |
| --- | --- |
| `model.js` | Vocabulário fechado (escalas, pisos, formatos), estado inicial, normalização e migração de versões anteriores. |
| `scoring.js` | Motor de marcador: pontos, jogos, sets, tie-breaks, serviço, situações de pressão. |
| `stats.js` | Agregações sobre o histórico: registos, agrupamentos, séries, padrões. |
| `demo.js` | Temporada fictícia, carregada a pedido e sempre marcada como tal. |

### `src/tactics/` — motor de decisão

| Ficheiro | Responsabilidade |
| --- | --- |
| `rules.js` | Catálogo declarativo de regras e avisos. Todo o conhecimento de ténis. |
| `engine.js` | Pontuação, incompatibilidades, seleção, memória de eficácia. Nenhum conhecimento de ténis. |

Esta separação é o ponto central do desenho: permite discutir e alterar as
regras sem tocar na aritmética, e afinar a aritmética sem mexer nas regras.
Documentado em [TACTICAL_ENGINE.md](TACTICAL_ENGINE.md).

### `src/core/` — infraestrutura

| Ficheiro | Responsabilidade |
| --- | --- |
| `store.js` | Um objeto de estado, mutações por `update()`, persistência e notificação. |
| `sync.js` | Modo online opcional (Supabase), com concorrência otimista. |
| `dom.js` | Interpolação segura de HTML, delegação de eventos, diálogos, descarregamentos. Os diálogos resolvem no clique ou na submissão, nunca no evento `close` do elemento: há navegadores onde esse evento não dispara e a promessa ficaria pendente para sempre. |
| `icons.js` | Conjunto de ícones SVG em linha (funciona sem rede). |

### `src/ui/` — apresentação

| Ficheiro | Responsabilidade |
| --- | --- |
| `app.js` | Casca: cabeçalho, barra de separadores, encaminhamento, despacho de ações. |
| `components.js` | Componentes de apresentação; funções puras que devolvem HTML. |
| `uistate.js` | Estado efémero da interface (filtros, separadores). Não é persistido. |
| `views/*.js` | Uma vista por separador, mais `competitions.js` e `review.js`, partilhados. |

## 4. Modelo de estado

Um único objeto, persistido em `localStorage` sob a chave `tennisiq.state.v2`:

```js
{
  schema: 2,
  matches: [ /* encontros terminados, do mais recente para o mais antigo */ ],
  active: null | { /* encontro em curso */ },
  draftProfile: { /* avaliação feita sem encontro criado */ },
  opponents: [ { id, name, createdAt } ],
  own: { fh: 'Alta', slice: 'Média', ... },
  competitions: [ { name, archived } ],
  settings: { theme, scoringMode, detailedPoints, trackServe, playerName },
  //            scoringMode: 'games' (predefinido) | 'points'
}
```

Um encontro:

```js
{
  id, opponentId, opponent, competition, date, time, surface, venue, format,
  profile: {
    hand, fh, bh, serve, ret, moveLat, moveFwd, net, cons, style,
    balls: [], notes, observed, inheritedFrom, confirmedAt,
  },
  score: { seed: [], log: [], firstServer },
  feedback: { 'press-bh': { value: 'Eficaz', atGame: 6 } },
  revisions: [ { at, score, games, cause, efficacy, decision, detail } ],
  checks: { 'press-bh': true },
  ending: 'normal' | 'retired-opponent' | 'retired-me' | 'walkover-…' | 'interrupted',
  result: 'V' | 'D' | 'I',
  demo: false,
  notes, used,
}
```

### 4.1 Identidade dos adversários

`opponents` é um registo permanente. Cada encontro guarda `opponentId` além do
nome, e tanto as agregações como a memória de eficácia agrupam por
identificador. A consequência prática: corrigir a grafia de um nome não parte
o histórico em dois nem apaga o que se aprendeu sobre a pessoa.
`ensureOpponent()` encontra ou cria a entrada comparando nomes sem acentos,
maiúsculas nem espaços redundantes — «rui   silva» e «Rui Silva» são o mesmo
adversário.

### 4.2 Coerência entre marcador e resultado

`result` nunca é escolhido diretamente. É calculado por `resultFor(ending,
live)`: se o formato foi cumprido, decorre de quem ganhou; se não foi, só há
vencedor quando alguém desistiu ou faltou, caso contrário o encontro fica
inconclusivo. Vale tanto ao terminar um encontro como ao editá-lo mais tarde,
e elimina a possibilidade de uma vitória registada sobre um marcador que não a
sustenta.

A validação de sets é igualmente estrita: `setIsWon()` só aceita os resultados
que um set pode realmente ter (6:0 a 6:4, 7:5, 7:6; e os equivalentes
deslocados no pro set). Resultados como 7:0 ou 8:3 são recusados na introdução
manual e na edição.

### 4.3 Registo ao jogo e registo ao ponto

O modo predefinido é **jogo a jogo**: um toque por jogo, que é o que se
consegue fazer em competição. Desse registo deriva-se tudo o que importa sem
pontos — quem servia cada jogo, serviços mantidos, breaks conseguidos e
sofridos, tie-breaks e sets.

O registo **ponto a ponto** é opcional e acrescenta o marcador do jogo em
curso (0/15/30/40, iguais, vantagem), break, set e match points, e a análise
de pontos. Com ele, dois registos adicionais ficam disponíveis: a etiqueta do
ponto (winner, erro forçado, erro não forçado, ace, dupla falta) e o serviço
em que o ponto foi jogado (1.º ou 2.º), ambos desligados por omissão.

`derive().analysis` traz as duas camadas no mesmo objeto. As contagens de
jogos (`serviceGames`, `holds`, `breaks`, `gamesWon`) existem sempre; as de
pontos ficam a zero quando não há pontos registados, e os painéis verificam
`hasGames` / `hasPoints` antes de mostrar cada secção.

### 4.4 O marcador é um registo de eventos

`score` não guarda o marcador: guarda como se lá chegou.

```js
score = {
  seed: [ { games: [6,4], tiebreak: null } ],   // sets herdados de importações
  log:  [ { k:'p', s:0 }, { k:'p', s:1 }, { k:'g', s:0 }, { k:'m', a:6, b:3 } ],
  firstServer: 0,
}
```

Tudo o que a interface mostra — sets, jogo atual, quem serve, cronologia,
break points — é derivado por reprodução do registo em `derive()`. Três
consequências:

- **Desfazer é exato.** Remove-se o último evento e reproduz-se. Não há estado
  parcialmente revertido.
- **Não existem marcadores impossíveis.** O estado não é escrito, é calculado.
- **A cronologia sai de graça.** O painel «Evolução do marcador» é um
  subproduto da reprodução.

O custo é recalcular a cada interação. Para um encontro de ténis — algumas
centenas de eventos — é irrelevante.

### 4.5 Normalização e migração

`normalizeState()` e `normalizeMatch()` correm sempre que o estado é carregado
ou restaurado. Preenchem campos em falta e convertem o formato da versão 1.1:

| Versão 1.1 | Versão 2.0 |
| --- | --- |
| `opp` | `opponent` |
| `format: 2 \| 1 \| 0` | `format: 'bo3' \| 'set1' \| 'training'` |
| `sets: [[6,4]]` + `games: [2,1]` | `score.seed` + `score.log` |
| `profile.ball: 'Alta'` | `profile.balls: ['Alta']` |
| `feedback: { id: 'Eficaz' }` | `feedback: { id: { value, atGame } }` |
| `own: { 'Direita': 'Alta' }` | `own: { fh: 'Alta' }` |
| `profile.move` | `profile.moveLat` + `profile.moveFwd` |
| sem identidade de adversário | `opponentId`, criado a partir do nome |
| sem motivo de fim | `ending: 'normal'` |

A chave antiga de `localStorage` (`tennisIQ-release-local-v1`) é lida se a nova
não existir, pelo que uma instalação da versão 1.1 no mesmo navegador é
recuperada automaticamente.

## 5. Interface

### Sem framework

O volume de interface não justifica React nem Preact. O padrão usado é:

1. uma vista é uma função `render(state) → string de HTML`;
2. a interação é declarada com `data-action="nome"`;
3. `app.js` tem um único ouvinte por tipo de evento e encaminha para a vista ativa;
4. uma ação muta o estado através de `update()`;
5. o *store* notifica e a vista é redesenhada inteira.

Redesenhar tudo é mais lento do que atualizar nós individuais, mas elimina
toda uma classe de erros de sincronização entre estado e ecrã. A exceção são
os campos de texto, que gravam com `{ silent: true }` para não perderem o
cursor; os seus valores são relidos no próximo desenho.

A interpolação passa por `html\`\`` (`src/core/dom.js`), que escapa cada valor
por omissão. HTML já construído tem de ser marcado explicitamente com `raw()`.

### Encaminhamento

Rotas por fragmento (`#/tatica`, `#/encontro`, `#/desempenho`, `#/historico`,
`#/configuracao`), para funcionarem em qualquer alojamento estático sem
reescritas no servidor. O botão «anterior» do navegador funciona.

### Sistema visual

Todas as cores, espaços, raios e tipos vivem em `src/styles/tokens.css`.
Nenhum componente escreve um valor de cor literal. O tema escuro é uma
redefinição das mesmas variáveis, seguindo o sistema por omissão.

A tipografia usa pilhas do sistema, para a aplicação abrir instantaneamente e
funcionar sem rede. Os títulos usam o corte de display da sans do sistema —
SF Pro Display no iOS, Segoe UI Variable no Windows — com peso 800 e aperto
negativo, que é de onde vem o aspeto contemporâneo. Servir um tipo próprio é
uma alteração de uma linha em `tokens.css` mais o ficheiro woff2.

Alvos de toque com um mínimo de 44 px, porque a aplicação é usada entre
pontos, de pé, com uma mão.

## 6. Persistência e sincronização

**Local (por omissão).** `localStorage`, gravação imediata mais uma gravação
diferida de 600 ms, e gravação forçada em `pagehide`.

**Online (opcional).** Preencher `config.js` com o URL e a chave pública de um
projeto Supabase ativa o modo online. O modelo é uma linha por utilizador na
tabela `tennis_state`, com o estado inteiro em JSON e um inteiro `version`
usado como concorrência otimista: uma gravação só é aceite se a versão em base
for a que esta sessão leu. Em caso de conflito, a sessão bloqueia a
sincronização e pede ao utilizador que exporte antes de resolver — nunca
sobrescreve em silêncio.

A gravação local acontece **sempre**, mesmo em modo online, para que um
encontro em curso sobreviva a uma falha de rede em campo.

A chave pública é visível no código por desenho. A segurança depende das
políticas RLS em `supabase/schema.sql` e da autenticação. Ver
[DEPLOYMENT.md](DEPLOYMENT.md).

## 7. Funcionamento offline

`sw.js` guarda a casca da aplicação em cache na instalação. Navegações usam
rede primeiro com recurso à cache; os restantes pedidos do mesmo domínio usam
cache primeiro com atualização em segundo plano; pedidos para outros domínios
(Supabase) nunca são colocados em cache.

O service worker **não é registado em `localhost`**: durante o desenvolvimento
serviria módulos antigos depois de cada edição. `main.js` remove ativamente
registos e caches anteriores quando corre em ambiente local.

Ao publicar uma versão nova é preciso alterar a constante `CACHE` em `sw.js`.

## 8. Verificação

`npm run check` corre `tools/check.mjs`: 76 verificações sobre

- **marcador** — jogos, vantagens, tie-breaks, super tie-break, desfazer,
  serviço, break, set e match points, formatos;
- **validação** — resultados de set impossíveis (7:0, 8:3, 6:5), pro set,
  introdução manual, coerência entre marcador, motivo de fim e resultado;
- **migração** — formatos da versão 1.1, escalas próprias, mobilidade num só
  eixo, identidade dos adversários;
- **motor tático** — prioridades, exequibilidade, incompatibilidades absolutas
  e simétricas, diversidade por família, memória ponderada, modificadores de
  piso e de pressão, contraindicações, níveis de evidência, geometria segundo
  a mão dominante;
- **importação** — ficheiros corrompidos, identificadores repetidos, datas e
  resultados inválidos, resumo de uma cópia válida;
- **estatísticas** — registos, confronto direto, média móvel, recuperação e
  gestão de vantagem;
- **documentação** — todas as regras e avisos documentados no repositório.

Não há navegador envolvido: o script importa apenas módulos de domínio e de
táticas, que não dependem do DOM. É essa a razão de a lógica estar separada da
interface.

## 9. Mapa de ficheiros

```
TennisIQ/
├─ index.html              casca da aplicação
├─ config.js               configuração do modo online (vazia por omissão)
├─ sw.js                   service worker
├─ manifest.webmanifest    instalação no ecrã principal
├─ serve.mjs               servidor de desenvolvimento, sem dependências
├─ vercel.json             cabeçalhos e URLs limpos
├─ package.json            apenas scripts; sem dependências
├─ assets/                 ícones gerados
├─ src/
│  ├─ main.js
│  ├─ core/      dom.js · icons.js · store.js · sync.js
│  ├─ domain/    model.js · scoring.js · stats.js · demo.js
│  ├─ tactics/   rules.js · engine.js
│  ├─ styles/    tokens.css · base.css · components.css
│  └─ ui/        app.js · components.js · uistate.js · views/ (review.js é partilhado)
├─ supabase/schema.sql     tabela e políticas RLS
├─ tools/        check.mjs · make-icons.mjs
├─ docs/mockups/ orientação gráfica de referência
└─ legacy/       versão 1.1 e protótipos, para consulta
```

## 10. Decisões registadas

| Decisão | Alternativa considerada | Razão |
| --- | --- | --- |
| Sem ferramenta de construção | Vite + TypeScript | Pasta sincronizada, publicação trivial, zero manutenção. |
| Marcador como registo de eventos | Estado mutável com pilha de cópias | Desfazer exato e impossibilidade de estados inválidos. |
| Redesenho total da vista | Atualização cirúrgica do DOM | Elimina dessincronizações; custo irrelevante a esta escala. |
| Catálogo separado da aritmética | Regras embebidas no motor | Permite rever as regras sem ler código. |
| Rotas por fragmento | Rotas por caminho | Funciona em qualquer alojamento estático sem reescritas. |
| Tipos do sistema | Google Fonts | Arranque instantâneo e funcionamento sem rede. |
| Alinhamento das escalas decidido no CSS | Heurística em JS pelo comprimento do rótulo | A heurística dava linhas umas ao lado e outras por baixo na mesma lista. |
| Resultado derivado do marcador | Resultado escolhido à mão | Impede encontros incoerentes; o motivo de fim cobre desistências. |
| Identificador permanente de adversário | Agrupar por nome | Renomear deixa de partir histórico e memória. |
| Dados fictícios marcados, não substitutos | Demonstração a apagar os dados reais | Permite experimentar sem risco e remover só o que é fictício. |
| Verificação em Node | Testes de navegador | Rápida, sem dependências, corre em CI sem configuração. |
