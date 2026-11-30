# TACTICAL_ENGINE.md — Motor de decisão tática

Documento de referência do motor que produz o plano de jogo. Descreve o
vocabulário de entrada, o catálogo completo de regras, as condições de
aplicação, a fórmula de prioridade, as incompatibilidades e os critérios de
avaliação de eficácia.

Código correspondente:

| Ficheiro | Papel |
| --- | --- |
| `src/tactics/rules.js` | Catálogo declarativo: o conhecimento de ténis. |
| `src/tactics/engine.js` | Aritmética da decisão: pesos, conflitos, seleção. |
| `src/domain/model.js` | Vocabulário fechado das escalas. |
| `tools/check.mjs` | Verificações automáticas do motor. |

O motor é **heurístico e explicável**, não estatístico. Cada recomendação
declara a condição que a acionou. Nada é inferido de dados que o utilizador
não tenha registado.

---

## 1. Entradas

### 1.1 Perfil do adversário

Oito características, avaliadas em escalas ordinais de três níveis. O índice 0
é sempre o nível mais fraco.

| Chave | Rótulo | Escala (0 → 2) |
| --- | --- | --- |
| `fh` | Direita | Fraca · Média · Forte |
| `bh` | Esquerda | Fraca · Média · Forte |
| `serve` | Serviço | Fraco · Médio · Forte |
| `ret` | Resposta | Fraca · Média · Forte |
| `moveLat` | Deslocação lateral | Limitada · Normal · Boa |
| `moveFwd` | Entrada no campo | Limitada · Normal · Boa |
| `net` | Rede | Pouca · Regular · Forte |
| `cons` | Consistência | Baixa · Média · Alta |
| `style` | Estilo | Defensivo · Equilibrado · Agressivo (não ordinal) |

Mais dois campos não ordinais:

- `hand` — **Destro** ou **Canhoto**. Não gera táticas por si, mas inverte a
  geometria das que dependem de direção (ver 2.10).
- `balls` — seleção múltipla das bolas que o incomodam: **Alta, Baixa,
  Rápida, Lenta, Profunda, Curta, Com ângulo**.

A mobilidade está separada em dois eixos porque são vulnerabilidades
diferentes e pedem táticas diferentes: quem se desloca mal de lado sofre com
ângulos; quem entra mal no campo sofre com variação de profundidade e com a
bola curta. Juntá-las num único valor perdia essa distinção.

Uma característica por avaliar é `''`. O motor nunca assume um valor: uma
regra que depende de uma característica não avaliada simplesmente não é
acionada.

### 1.2 Perfil próprio

Onze competências em escala **Baixa · Média · Alta**: direita, esquerda,
serviço, resposta, topspin, slice, vólei, amortie, mobilidade, consistência,
resistência.

O perfil próprio não gera recomendações; **restringe-as**. Uma competência
avaliada como *Baixa* torna inexequíveis as regras que dependem dela.
Uma competência **por avaliar conta como exequível**, para que a aplicação seja
útil antes de o utilizador preencher o perfil.

### 1.3 Contexto

- **Piso**: terra batida, rápido, relva, sintético, outro.
- **Condições**: outdoor ou coberto.
- **Formato**: melhor de 3, melhor de 3 com super tie-break, 1 set, pro set, treino.

### 1.4 Estado do encontro

Derivado do marcador (`src/domain/scoring.js`):

- jogos disputados, sets ganhos;
- **momento** — os três últimos jogos, como `MMM` (todos meus) ou `AAA` (todos dele);
- **pressão** — break point, set point ou match point no ponto seguinte;
- avaliações de eficácia declaradas neste encontro.

### 1.5 Memória

Avaliações explícitas de eficácia guardadas em encontros anteriores, em dois
conjuntos: **as deste adversário** e **as globais**.

---

## 2. Catálogo de regras

### 2.0 Anatomia de uma regra

Cada padrão tático declara sete coisas. O ficheiro `src/tactics/rules.js` é
uma lista destes objetos e mais nada.

| Campo | O que é | Onde aparece |
| --- | --- | --- |
| `id` | Identificador estável. Nunca muda, porque é a chave da memória de eficácia. | interno |
| `summary` | Descrição: a intenção numa frase. | sob o título, no plano |
| `base(c)` | Condições de aplicação, traduzidas em prioridade de 0 a 10. | tabelas de 2.1 a 2.9 |
| `against` | Contraindicações: quando **não** usar, mesmo quando acionada. | «Quando não usar», no plano |
| `requires(c)` | Requisitos técnicos próprios. Devolve `null` se exequível, ou a razão. | «Não aplicáveis agora» |
| `test` | Teste de validação a fazer nos primeiros jogos. | lista «Testar nos primeiros 3 jogos» |
| `cues` | Recomendações de execução. Podem depender do contexto (ver 2.10). | sob a descrição, no plano |

As contraindicações são distintas dos avisos da secção 3: um aviso é uma
restrição do encontro inteiro; uma contraindicação pertence a uma tática
concreta e só faz sentido com ela. Exemplo, em `vary-depth`: *«Bola curta com
o adversário dentro do campo é ponto perdido. Só depois de o empurrares.»*

Vinte regras, agrupadas em nove famílias. A família serve dois propósitos:
garantir diversidade no plano e definir incompatibilidades.

A coluna **Base** indica a prioridade atribuída quando a condição se verifica.
Zero significa que a regra não é acionada de todo.

### Família `alvo` — explorar o lado fraco

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `press-bh` | Pressionar a esquerda | esquerda Fraca | 10 |
| | | esquerda Média **e** direita Forte | 6 |
| `press-fh` | Pressionar a direita | direita Fraca | 10 |
| | | direita Média **e** esquerda Forte | 6 |

Exequibilidade: sem restrição.
Modificadores: terra batida +1.
Incompatibilidade absoluta: `press-bh` ↔ `press-fh`.
Incompatibilidade parcial: com `center-neutral` (atacar um lado contradiz
fechar ângulos pelo meio).

### Família `altura` — mudar o ponto de impacto

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `high-heavy` | Alto e profundo | bola Alta incomoda | 10 |
| | | estilo Agressivo | 5 |
| | | entrada no campo Limitada | 4 |
| `slice-low` | Slice baixo e profundo | bola Baixa incomoda | 10 |
| | | esquerda Fraca **e** entrada no campo Limitada | 6 |

Exequibilidade: `high-heavy` requer topspin ≥ Média; `slice-low` requer slice ≥ Média.
Modificadores: `high-heavy` terra batida +2, rápido −1, relva −2, coberto −1;
`slice-low` relva +2, rápido +1, terra batida −1.
Incompatibilidade absoluta: `high-heavy` ↔ `slice-low`.
Incompatibilidade parcial: `high-heavy` com `take-time`.

### Família `ritmo` — gerir a velocidade da troca

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `take-time` | Retirar tempo | bola Rápida incomoda | 9 |
| | | deslocação lateral Limitada **e** consistência Alta | 6 |
| `take-pace` | Retirar ritmo | bola Lenta incomoda | 9 |
| | | estilo Agressivo **e** consistência Baixa | 7 |
| `vary-rhythm` | Alternar ritmos | consistência Alta **e** estilo Defensivo | 7 |
| | | consistência Alta | 5 |

Exequibilidade: `take-time` requer consistência própria ≥ Média.
Modificadores: `take-time` rápido +1, relva +1, terra batida −1, coberto +1;
`take-pace` terra batida +1, rápido −1.
Incompatibilidade absoluta: `take-time` ↔ `take-pace`.
Incompatibilidade parcial: `take-time` com `extend-rallies` e `high-heavy`;
`vary-rhythm` com `take-time` e `take-pace`.

### Família `geometria` — usar o espaço

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `cross-deep` | Construir na diagonal | sempre (padrão de base) | 4 |
| `wide-angles` | Abrir ângulos | deslocação lateral Limitada | 9 |
| | | bola Com ângulo incomoda | 8 |
| `change-line` | Mudar paralelo na bola curta | deslocação lateral Limitada **e** há lado fraco | 7 |
| | | há lado fraco | 5 |
| `center-neutral` | Neutralizar pelo centro | estilo Agressivo **e** deslocação lateral Boa | 7 |
| | | estilo Agressivo | 6 |
| | | rede Forte | 5 |

Exequibilidade: `wide-angles` requer topspin ≥ Média; `change-line` requer direita ≥ Média.
Modificadores: `wide-angles` terra batida +1; `change-line` rápido +1.
Incompatibilidade absoluta: `wide-angles` ↔ `center-neutral`.
Incompatibilidade parcial: `change-line` com `cross-deep`.

`cross-deep` é a única regra sempre ativa. Garante que existe sempre um plano,
mesmo sem nenhuma avaliação feita.

### Família `profundidade` — controlar a posição dele no campo

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `depth-push` | Empurrar com profundidade | bola Profunda incomoda | 9 |
| | | estilo Agressivo | 6 |
| | | resposta Forte | 5 |
| `vary-depth` | Variar profundidade | bola Curta incomoda | 9 |
| | | entrada no campo Limitada | 7 |
| | | estilo Defensivo **e** consistência Alta | 6 |

Exequibilidade: `vary-depth` requer amortie **ou** slice ≥ Média.
Modificadores: `vary-depth` terra batida +1, relva −1.
Incompatibilidade parcial: `depth-push` ↔ `vary-depth` (intenções opostas, mas
combináveis numa sequência deliberada, por isso não é absoluta).

### Família `rede` — encurtar o ponto

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `draw-to-net` | Atraí-lo à rede | rede Pouca | 9 |
| | | rede Regular **e** entrada no campo Limitada | 6 |
| `come-to-net` | Subir atrás de bola profunda | pior dos dois lados dele é Fraco | 8 |
| | | deslocação lateral Limitada | 6 |

Exequibilidade: `draw-to-net` requer slice ≥ Média; `come-to-net` requer vólei ≥ Média.
Modificadores: `draw-to-net` terra batida +1; `come-to-net` relva +2, rápido +1,
terra batida −1, coberto +1.
Incompatibilidade parcial: `draw-to-net` com `depth-push`; `come-to-net` com `extend-rallies`.

### Família `paciência` — gerir o risco

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `extend-rallies` | Prolongar as trocas | consistência Baixa | 9 |
| | | estilo Agressivo | 6 |
| | | (nenhuma das anteriores) | 3 |
| `attack-short` | Atacar a bola curta | estilo Defensivo | 8 |
| | | consistência Alta | 6 |

Exequibilidade: `extend-rallies` requer resistência própria ≥ Média;
`attack-short` requer mobilidade própria ≥ Média.
Modificadores: `extend-rallies` terra batida +2, rápido −1, relva −1.

### Família `serviço`

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `serve-weak-wing` | Servir para o lado fraco | existe um lado mais fraco identificado | 8 |
| `first-serve-pct` | Garantir o primeiro serviço | resposta dele Forte | 8 |
| | | serviço próprio Baixo | 7 |
| `serve-plus-one` | Serviço mais primeira bola | resposta dele Fraca **e** serviço próprio ≥ Média | 8 |
| | | serviço próprio Alto | 6 |

Exequibilidade: `serve-plus-one` requer serviço próprio ≥ Média.
Modificadores: `serve-plus-one` rápido +1, relva +1.

### Família `resposta`

| id | Título | Condições de aplicação | Base |
| --- | --- | --- | --- |
| `attack-second` | Atacar o segundo serviço | serviço dele Fraco | 9 |
| | | serviço dele Médio | 5 |
| `return-deep-center` | Resposta profunda pelo centro | serviço dele Forte | 8 |

Exequibilidade: `attack-second` requer resposta própria ≥ Média.
Modificadores: `return-deep-center` rápido +1, relva +1.

### 2.10 Geometria e mão dominante

A mão dominante não aciona nem exclui táticas: altera a **execução** das que
dependem de direção. Em português de ténis, «direita» e «esquerda» designam o
golpe, não o lado do campo, pelo que as características do adversário são
independentes da mão. O que muda é onde cada golpe fica no court.

| Lado fraco | Adversário destro | Adversário canhoto |
| --- | --- | --- |
| Esquerda | Serviço aberto no lado da **vantagem**; ao corpo na igualdade | Serviço aberto no lado da **igualdade**; ao corpo na vantagem |
| Direita | Serviço aberto no lado da **igualdade** | Serviço aberto no lado da **vantagem** |

O mesmo se aplica à diagonal de trabalho: contra um destro, a esquerda dele
cruza com a direita do jogador; contra um canhoto, cruza com a esquerda.

As recomendações afetadas são `serve-weak-wing` (a primeira indicação de
execução é gerada em função da mão) e `change-line` (a justificação nomeia a
diagonal correta). Além disso, o aviso `lefty` lembra que a geometria inteira
se inverte e pede confirmação nos primeiros jogos.

---

## 3. Avisos

Os avisos não competem por prioridade e não entram na memória de eficácia.
São restrições que acompanham o plano, apresentadas no cartão **A evitar**.

| id | Condição | Aviso |
| --- | --- | --- |
| `no-short-to-fh` | direita Forte | Evitar bolas curtas à direita. |
| `no-auto-bh` | esquerda Forte | Não insistir automaticamente na esquerda. |
| `net-strong` | rede Forte | Bola curta previsível convida-o à rede; preparar passing baixo ou lob. |
| `serve-strong` | serviço Forte | Aceitar trocas longas nos jogos de serviço dele. |
| `retriever` | deslocação lateral Boa **e** consistência Alta | Winners forçados são a forma mais rápida de perder. |
| `lefty` | adversário Canhoto | A geometria do serviço e da troca inverte-se; confirmar nos primeiros jogos. |
| `own-stamina` | resistência própria Baixa **e** consistência dele Alta | Procurar decidir em 4 a 8 bolas. |
| `own-cons` | consistência própria Baixa | A margem sobre a rede é a melhor tática isolada. |

---

## 4. Fórmula de prioridade

Para cada regra elegível:

```
prioridade = base
           + modificador de piso          (−2 … +2)
           + modificador de condições     (−1 … +1)
           + modificador de estado        (−2 … +2)
           + memória deste adversário     (−6 … +6)
           + memória global × 0,4         (−2,4 … +2,4)
           + confirmação neste encontro   (0 ou +15)
           − penalização por conflito parcial (2,5 por conflito)
```

Os pesos estão reunidos na constante `WEIGHTS` em `src/tactics/engine.js`.

### 4.1 Exclusões (portas, aplicadas antes da pontuação)

Uma regra é excluída, e não apenas despromovida, quando:

1. **Base igual a zero** — nenhuma condição de aplicação foi acionada.
2. **Inexequível** — depende de uma competência própria avaliada como *Baixa*.
   O motivo é mostrado ao utilizador em «Porquê este plano → Não aplicáveis agora».
3. **Marcada como ineficaz neste encontro** — o utilizador testou-a hoje e
   declarou que não resultou. Sai do plano até ao fim do encontro.

### 4.2 Memória de eficácia

Para cada regra, sobre os encontros anteriores:

```
peso(i)     = 0,85^i                   i = 0 no encontro mais recente
saldo       = Σ peso(i)·sinal(i) / Σ peso(i)        sinal: +1 eficaz, −1 ineficaz
confiança   = min(1, n / 3)            n = número de avaliações
ajuste      = 6 × saldo × confiança
```

Três consequências desenhadas de propósito:

- **Recência**: uma avaliação de há cinco encontros pesa cerca de metade da
  mais recente (0,85⁵ ≈ 0,44).
- **Prudência**: com uma só avaliação, o ajuste vale um terço do seu valor
  máximo. São precisas três observações para a memória pesar a 100%.
- **Simetria**: uma tática repetidamente ineficaz contra este adversário é
  despromovida com a mesma força com que uma eficaz é promovida.

A memória global (todos os adversários) entra com 40% do peso. Serve para
captar tendências do próprio jogador — «o slice baixo raramente me resulta» —
sem sobrepor-se ao que se sabe deste adversário em concreto.

**Observação isolada ou tendência?** O ajuste numérico já pondera a confiança,
mas isso não chega: apresentar «1 eficaz» e «6 eficaz» com o mesmo aspeto faz
o jogador tratá-los como equivalentes. Por isso cada tática do plano exibe
também o nível de evidência, calculado em `evidenceLevel()`:

| Avaliações (n) | Concordância | Rótulo |
| --- | --- | --- |
| 0 | — | Sem histórico |
| 1 – 2 | qualquer | **Observação isolada (n)** |
| ≥ 3 | \|saldo\| < 0,34 | **Resultados mistos (n)** |
| ≥ 3 | saldo ≥ 0,34 | **Tendência favorável (n)** |
| ≥ 3 | saldo ≤ −0,34 | **Tendência desfavorável (n)** |

### 4.3 Modificador de estado

Aplicado apenas durante um encontro:

| Situação | Efeito |
| --- | --- |
| Break, set ou match point no próximo ponto | +2 às táticas de baixo risco; −2 às de risco elevado |
| Três jogos perdidos seguidos (`AAA`) | +2 às táticas ainda não testadas neste encontro |
| A partir do 16.º jogo, resistência própria Alta | +2 a `extend-rallies` |
| A partir do 16.º jogo, resistência própria Baixa | −2 a `extend-rallies`, +1 a `serve-plus-one` |

Táticas de baixo risco: `cross-deep`, `first-serve-pct`, `extend-rallies`,
`return-deep-center`, `center-neutral`.
Táticas de risco elevado: `change-line`, `come-to-net`, `vary-depth`, `take-time`.

---

## 5. Incompatibilidades

Duas categorias:

**Absoluta** (`hard`). As duas regras pedem comportamentos opostos; só uma pode
estar no plano. Resolve-se a favor da mais bem classificada; a outra é removida
e o motivo é mostrado («Excluídas por incompatibilidade»). As incompatibilidades
absolutas são simétricas — `tools/check.mjs` verifica-o.

| Par | Razão |
| --- | --- |
| `press-bh` ↔ `press-fh` | Não se pode pressionar os dois lados como prioridade. |
| `high-heavy` ↔ `slice-low` | Alturas de impacto opostas. |
| `take-time` ↔ `take-pace` | Direções de ritmo opostas. |
| `wide-angles` ↔ `center-neutral` | Abrir e fechar ângulos ao mesmo tempo. |

**Parcial** (`soft`). As regras convivem, mas competem pela mesma atenção. A
regra pior classificada sofre −2,5 de prioridade por cada conflito parcial com
uma já escolhida. Se, depois da penalização, outra candidata passar à frente, é
essa que entra.

### Diversidade por família

O plano aceita **no máximo uma tática por família**. Sem esta regra, um perfil
muito marcado produziria três variantes do mesmo plano. Se a restrição impedir
o preenchimento das três posições, é levantada numa segunda passagem.

---

## 6. Avaliação de eficácia

O plano é uma hipótese. O motor fecha o ciclo com dois sinais.

### 6.1 Sinal explícito

Durante o encontro, cada tática do plano pode ser marcada como **Eficaz**,
**Inconclusivo** ou **Ineficaz**. É este sinal que alimenta a memória.

Efeitos imediatos:

- *Eficaz* → +15 de prioridade, o que a fixa em primeiro lugar neste encontro.
- *Ineficaz* → exclusão até ao fim do encontro.
- *Inconclusivo* → sem efeito; fica registado para consulta.

### 6.2 Sinal implícito

Quando uma tática é marcada, guarda-se também o número de jogos já disputados
(`atGame`). A partir daí o motor calcula o saldo de jogos desde a adoção:

| Jogos ganhos desde a adoção | Sinal automático sugerido |
| --- | --- |
| ≥ 60% | Eficaz |
| 41% – 59% | Inconclusivo |
| ≤ 40% | Ineficaz |

O sinal implícito é **mostrado, não aplicado**. Aparece sob o seletor, na forma
«Desde que foi adotada: 4–1 em jogos. Sinal automático: eficaz». A decisão
continua a ser do jogador, porque o resultado de um jogo depende de muito mais
do que a tática escolhida — e dois jogos são uma amostra pequena de mais para
decidir sozinhos. Abaixo de dois jogos não é mostrado nenhum sinal.

### 6.3 Revisão em campo

O jogador declara se o plano está a funcionar (*Sim / Parcialmente / Não*) e
qual é a principal dificuldade. A combinação produz uma decisão:

| Dificuldade declarada | Decisão | Fundamento |
| --- | --- | --- |
| Erros próprios | Corrigir a execução | O problema é de execução, não de plano. Mudar o plano esconde a causa. |
| Movimentação | Corrigir a posição | Idem: split step e recuperação antes de qualquer mudança tática. |
| O adversário mudou | Reavaliar o perfil | As condições de aplicação deixaram de ser válidas; recalcular. |
| Condições (vento, luz, piso) | Adaptar às condições | Mais margem e mais rotação; não é questão de padrão. |
| Outra, com eficácia *Não* | Testar a alternativa | Passa à segunda tática do plano. |
| Outra, com eficácia *Parcialmente* | Manter e insistir | Melhorar a execução antes de mudar de ideia. |
| Outra, com eficácia *Sim* | Manter e observar | Consolidar. |

A ordem desta tabela é deliberada: **a causa tem precedência sobre a eficácia
percebida**. Trocar de plano quando o problema é execução é o erro tático mais
comum, e o motor recusa-se a fazê-lo.

Cada revisão é registada com o marcador do momento, ficando disponível no
histórico do encontro.

### 6.4 Leitura do momento

Independentemente da revisão, o motor comenta o estado do encontro:

| Situação | Mensagem |
| --- | --- |
| Três jogos perdidos seguidos | Diagnosticar a causa antes de mudar de plano. |
| Três jogos ganhos seguidos | Consolidar o padrão; não variar sem necessidade. |
| Break / set / match point | Primeira bola em campo, alvo com margem, padrão conhecido. |
| Primeiro set perdido | Mudar uma variável de cada vez e dar-lhe dois jogos para avaliar. |

---

## 7. Completude e confiança

O plano indica sempre quantas das sete características nucleares estão
avaliadas (o estilo não conta, por não ser ordinal):

| Avaliadas | Estado |
| --- | --- |
| 0 – 3 | Plano provisório: confirma em campo |
| 4 – 6 | Plano adaptado às observações |
| 7 | Plano completo |

Abaixo de quatro características, a recomendação assenta sobretudo em padrões
de base. Isto é dito ao utilizador em vez de escondido.

---

## 8. Como alterar o motor

**Acrescentar uma tática**: acrescentar um objeto a `TACTICS` em
`src/tactics/rules.js` com os sete campos da secção 2.0, mais `family`, `why`
e, se for caso disso, `surface`, `venue`, `hard` e `soft`. Declarar `hard` em
ambos os lados do par. Acrescentar a linha à tabela da secção 2 deste
documento. `tools/check.mjs` verifica que todas as regras têm contraindicações,
teste e pelo menos duas indicações de execução, que as incompatibilidades
absolutas são simétricas e que tudo está documentado aqui.

**Afinar prioridades**: alterar `WEIGHTS` em `src/tactics/engine.js` e atualizar
a secção 4. Correr `npm run check`.

**Não fazer**: colocar conhecimento de ténis em `engine.js`, ou pontuações
literais espalhadas pelas vistas. A separação entre catálogo e aritmética é o
que permite discutir as regras sem ler código.

---

## 9. Limites conhecidos

- As prioridades de base foram escolhidas por julgamento, não calibradas contra
  resultados. A memória de eficácia é o mecanismo previsto para as corrigir ao
  longo do tempo, por adversário.
- A memória cruza tática e adversário, mas não tática e piso. Com volume
  suficiente de encontros seria uma extensão natural.
- A mão dominante altera a geometria das recomendações, mas o motor não modela
  o efeito do canhoto na rotação da bola (o slice e o kick saem para o lado
  contrário), que é a segunda diferença prática.
- O motor não modela o marcador como fator tático além das situações de pressão
  listadas: não distingue, por exemplo, 0-40 de 40-0 num jogo de serviço.
- Não há modelo de fadiga real, apenas a contagem de jogos.
- O sinal implícito de eficácia usa jogos, não pontos, mesmo quando o registo é
  ponto a ponto. Pontos dariam uma amostra maior e é a evolução óbvia.
