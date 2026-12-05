# Tennis IQ

**O teu jogo. Os teus dados. As tuas decisões.**

Aplicação pessoal para ténis amador de competição: avaliar o adversário no
aquecimento, obter um plano de jogo concreto, registar o encontro ponto a
ponto e aprender, encontro a encontro, o que funciona contra quem.

Versão 2.10.0 · aplicação web estática · sem dependências · português de Portugal.

---

## O que faz

**Antes do encontro.** Avalia o adversário com um toque em cada escala: mão
dominante, nove características e as bolas que o incomodam. O motor devolve
três prioridades táticas, cada uma com indicações de execução, um teste para
os primeiros jogos e as suas contraindicações — quando *não* a usar. Cada
recomendação diz porque foi escolhida.

**Durante o encontro.** Um toque por jogo. Num só ecrã: o set em curso em
destaque, quem serve a seguir, o aviso de quem está a servir para o set ou
para o encontro, a evolução jogo a jogo, a estratégia em curso e a revisão
tática. A 6-6 os botões passam sozinhos a contar pontos, e o set decisivo em
super tie-break conta pontos até 10; desfazer exato. Valida cada hipótese em
campo: o que resultou fica, o que não resultou sai do plano.

Formatos: 1 set, melhor de 3, melhor de 5,
pro set até 9 jogos e treino. Quem quiser mais detalhe pode ligar o registo
ponto a ponto, com etiquetas por ponto e 1.º/2.º serviço.

**Depois.** Histórico por adversário, piso, condições, horário e competição,
com filtros globais. Serviços mantidos e breaks, média móvel da forma recente,
recuperação depois de perder o primeiro set e gestão da vantagem depois de o
ganhar. Confronto direto, padrões detetados automaticamente, eficácia
histórica de cada tática — e a distinção entre uma observação isolada e uma
tendência. Sobretudo: a próxima vez que jogares contra a mesma pessoa, o plano
já sabe o que funcionou da última vez.

## Começar

Requisito: Node.js 18 ou superior. Não há dependências para instalar.

```powershell
npm run dev
```

Abrir <http://localhost:4173>.

Para experimentar com dados: **Configuração → Dados de demonstração →
Carregar demonstração** (24 encontros fictícios).

Verificar o núcleo, sem navegador:

```powershell
npm run check
```

> Abrir `index.html` com duplo clique **não funciona**: a aplicação usa
> módulos ES, que os navegadores só carregam por HTTP.

## Publicar

Resumo; o procedimento completo está em [DEPLOYMENT.md](DEPLOYMENT.md).

1. `git push` para um repositório privado no GitHub.
2. Importar na Vercel como **Other**, sem comando de construção e com a raiz
   como diretório de saída.
3. No telemóvel: *Partilhar → Adicionar ao ecrã principal*.

Com o service worker ativo, a aplicação abre e funciona sem rede — que é o
estado normal num court.

## Onde ficam os dados

**Modo local (por omissão).** Tudo fica no navegador onde foi introduzido.
Nenhum pedido sai do dispositivo, nenhuma telemetria.

**Modo online (opcional).** Preenchendo `config.js` com um projeto Supabase,
os dados sincronizam entre dispositivos, numa linha privada protegida por
políticas RLS. Instruções em [DEPLOYMENT.md](DEPLOYMENT.md), secção 4.

Em qualquer dos modos: **exporta uma cópia JSON com regularidade**
(Histórico → Dados e segurança).

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [REQUIREMENTS.md](REQUIREMENTS.md) | Requisitos funcionais e não funcionais, regras de negócio, âmbito, questões em aberto. |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Camadas, modelo de estado, decisões de desenho e respetivas razões. |
| [TACTICAL_ENGINE.md](TACTICAL_ENGINE.md) | Catálogo completo das regras táticas, condições, prioridades, incompatibilidades e critérios de eficácia. |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Execução local, GitHub, Vercel, Supabase, cópias de segurança, resolução de problemas. |
| [CHANGELOG.md](CHANGELOG.md) | Histórico de versões. |

## Estrutura

```
index.html · config.js · sw.js · manifest.webmanifest · serve.mjs
src/
  core/      infraestrutura: estado, persistência, sincronização, DOM, ícones
  domain/    modelo, marcador, estatísticas, dados de demonstração
  tactics/   catálogo de regras + motor de decisão
  styles/    tokens, base, componentes
  ui/        casca, componentes e vistas
supabase/    tabela e políticas RLS
tools/       verificações e geração de ícones
docs/        mockups de referência
legacy/      versão 1.1 e protótipos anteriores
```

## O motor tático em três linhas

Cada regra declara as suas condições de aplicação, uma prioridade de base, as
competências próprias de que depende e com que outras regras é incompatível.
O motor soma à prioridade os ajustes de piso, de condições, de momento do
encontro e de memória de eficácia; elimina o que é inexequível ou
incompatível; e devolve três táticas de famílias distintas. Depois pergunta se
funcionaram — e é essa resposta que entra no cálculo da próxima vez.

Detalhe completo, incluindo a fórmula e os pesos, em
[TACTICAL_ENGINE.md](TACTICAL_ENGINE.md).

## Limites

As recomendações são heurísticas construídas a partir das tuas próprias
observações e do teu histórico. Não são avaliação profissional e não
substituem um treinador.

A aplicação é de utilizador único e não suporta pares. Quando o mesmo
encontro é editado em dois dispositivos antes de sincronizarem, fica a versão
que está na conta. Os limites conhecidos estão listados em
[REQUIREMENTS.md](REQUIREMENTS.md), secção 8.

Antes de usar em prova, confirma o regulamento quanto à consulta de
dispositivos durante o encontro.

## Origem

Esta versão reescreve de raiz a versão 1.1, preservando o seu modelo de dados
(que é migrado automaticamente) e as suas decisões acertadas: competições
obrigatórias, memória por adversário, revisão tática em campo e sincronização
privada opcional. O código anterior está em `legacy/`, para consulta. O que
mudou está em [CHANGELOG.md](CHANGELOG.md).
