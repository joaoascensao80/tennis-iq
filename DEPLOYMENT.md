# DEPLOYMENT.md — Execução local, GitHub e Vercel

Três etapas independentes: correr localmente, publicar o código no GitHub,
publicar a aplicação na Vercel. O modo online (Supabase) é opcional e pode ser
acrescentado depois.

---

## 1. Correr localmente

Requisito único: **Node.js 18 ou superior**. Não há dependências para instalar.

```powershell
cd "G:\O meu disco\Pessoal\TennisIQ"
```

```powershell
npm run dev
```

Abrir <http://localhost:4173>.

Para usar outra porta:

```powershell
node serve.mjs --port 8080
```

> **Porque é preciso um servidor.** A aplicação usa módulos ES, que os
> navegadores recusam carregar a partir de `file://`. Abrir `index.html` com
> duplo clique não funciona. `serve.mjs` é um servidor estático de 80 linhas
> sem dependências, usado apenas em desenvolvimento.

### Verificar o núcleo

```powershell
npm run check
```

Corre as verificações do marcador, da migração de dados, do motor tático e das
estatísticas. Não precisa de navegador. Deve terminar com
`76 verificações passaram.`

### Experimentar com dados

Configuração → **Dados de demonstração** → *Carregar demonstração*: 24
encontros fictícios contra seis adversários, com avaliações de eficácia que
alimentam a memória do motor. *Começar do zero* limpa tudo.

---

## 2. Publicar o código no GitHub

O repositório já está inicializado com um primeiro commit.

### 2.1 Criar o repositório remoto

Criar em <https://github.com/new> um repositório **privado** chamado
`tennis-iq`, sem README, sem `.gitignore` e sem licença (o projeto já os tem).

### 2.2 Ligar e enviar

```powershell
git remote add origin https://github.com/<utilizador>/tennis-iq.git
```

```powershell
git push -u origin main
```

Se tiver a CLI do GitHub instalada, as duas etapas resumem-se a:

```powershell
gh repo create tennis-iq --private --source . --push
```

### 2.3 O que não deve ser enviado

`.gitignore` já exclui `node_modules/`, `.vercel/`, ficheiros de ambiente e
`config.local.js`. O `config.js` **é** enviado: contém apenas o URL e a chave
pública, que são visíveis no código por desenho. Nunca acrescentar ali a
`service_role`, uma *secret key* ou uma palavra-passe.

---

## 3. Publicar na Vercel

### 3.1 Importar

1. Entrar em <https://vercel.com/new> e importar o repositório.
2. **Framework Preset:** `Other`.
3. **Build Command:** deixar vazio.
4. **Output Directory:** deixar vazio (a raiz do repositório).
5. **Install Command:** deixar vazio.
6. *Deploy*.

Não há passo de construção: a Vercel serve os ficheiros tal como estão.
`vercel.json` já define URLs limpos e os cabeçalhos de segurança
(`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`), além de
impedir que `sw.js` fique em cache.

### 3.2 Confirmar

Depois do *deploy*, abrir o URL e verificar:

- a aplicação carrega na vista **Tática**;
- a consola do navegador não mostra erros;
- criar um encontro, registar pontos, finalizar, ver no histórico;
- exportar JSON;
- recarregar a página e confirmar que os dados persistem.

### 3.3 Instalar no telemóvel

No Safari (iOS): *Partilhar* → *Adicionar ao ecrã principal*.
No Chrome (Android): menu → *Instalar aplicação*.

Com o service worker ativo, a aplicação abre e funciona sem rede. Os dados
ficam no dispositivo.

### 3.4 Publicar uma versão nova

`git push` para `main`; a Vercel publica automaticamente.

**Ao alterar ficheiros da aplicação, incrementar a constante `CACHE` em
`sw.js`** (por exemplo `tennisiq-v2.0.1`). Sem isso, os dispositivos que já
têm a versão anterior em cache continuam a servir os ficheiros antigos.
Se acrescentar ficheiros novos a `src/`, acrescentá-los também à lista `SHELL`
no mesmo ficheiro.

---

## 4. Sincronizar entre dispositivos (Supabase)

Por omissão a aplicação funciona em **modo local**: os encontros ficam apenas
no navegador onde foram introduzidos, e o telemóvel e o computador são dois
arquivos separados. O modo online acrescenta uma conta privada e põe os dois
a ver os mesmos dados.

É gratuito no plano Free do Supabase e demora cerca de dez minutos, uma vez
só.

### 4.1 Criar o projeto

1. Entrar em <https://supabase.com/dashboard> e criar conta (dá para entrar
   com o GitHub).
2. **New project**. Escolher um nome, gerar a palavra-passe da base de dados
   e guardá-la num sítio seguro — não é usada pela aplicação, mas é a chave
   de recuperação do projeto. Escolher uma região europeia.
3. Esperar um ou dois minutos pelo arranque.

### 4.2 Criar a tabela

No menu lateral, **SQL Editor** → **New query**. Colar o conteúdo de
[`supabase/schema.sql`](supabase/schema.sql) e carregar em **Run**.

Cria a tabela `tennis_state` e as políticas RLS que restringem cada linha ao
seu dono. Executa-se **uma única vez** num projeto novo.

### 4.3 Criar a conta e fechar a porta

1. **Authentication → Users → Add user → Create new user**. Pôr o email e uma
   palavra-passe forte, e marcar **Auto Confirm User**. É com estas
   credenciais que se entra na aplicação.
2. **Authentication → Sign In / Providers → Email**, e desligar **Allow new
   users to sign up**.

O ponto 2 não é opcional. A chave pública da aplicação é visível a quem abrir
o site, e o repositório é público: com os registos abertos, qualquer pessoa
podia criar conta no projeto. Com os registos fechados e as políticas RLS
ativas, a chave sozinha não dá acesso a nada.

### 4.4 Ligar a aplicação

No Supabase, **Project Settings → API**, e copiar dois valores:

- **Project URL** — algo como `https://xxxxxxxxxxxx.supabase.co`
- **Publishable key** (ou `anon public`, nos projetos mais antigos)

Nunca a `service_role` nem uma *secret key*. A aplicação recusa-as.

Na aplicação, **Configuração → Sincronizar entre dispositivos**, colar os dois
valores e carregar em **Ligar sincronização**. A página recarrega e passa a
pedir o email e a palavra-passe criados em 4.3.

Repetir este passo em cada dispositivo. A ligação fica guardada no próprio
dispositivo e nunca entra no código, o que mantém o repositório limpo.

> Também é possível preencher `config.js` no repositório em vez disto. Tem a
> desvantagem de pôr o URL e a chave no código e de obrigar a publicar de
> novo; o campo na aplicação tem precedência sobre o ficheiro.

### 4.5 O primeiro acesso de cada dispositivo

Ao entrar pela primeira vez, a aplicação compara o que está na conta com o
que está no dispositivo:

| Conta | Dispositivo | O que acontece |
| --- | --- | --- |
| vazia | com encontros | os encontros locais são enviados para a conta |
| com encontros | vazio | os encontros da conta descem para o dispositivo |
| com encontros | com encontros | **juntam-se**, sem perguntar nada |

Os encontros são unidos pelo identificador: nenhum se perde. Quando o mesmo
encontro existe dos dois lados, fica o da conta, por ser o que os outros
dispositivos já viram. O encontro em curso fica no aparelho onde está a ser
jogado.

### 4.6 Validar

1. No computador, entrar e criar um encontro de teste. Esperar por
   **Guardado online**.
2. No telemóvel, ligar a sincronização, entrar e confirmar que o encontro
   aparece.
3. Abrir o site sem sessão iniciada e confirmar que não se vê nada.
4. No Supabase, confirmar que a tabela tem RLS ativa.
5. Apagar o encontro de teste.

### 4.7 Operação

- **Esperar pela indicação `Guardado online`** antes de fechar a aplicação ou
  mudar de dispositivo.
- Em caso de conflito a aplicação bloqueia novas gravações remotas e avisa.
  **Exportar JSON antes de recarregar**, e depois reconciliar.
- Não usar os dois dispositivos em simultâneo no mesmo encontro.
- A sessão fica guardada no dispositivo e renova-se sozinha: abre-se a
  aplicação e entra-se direto. Só volta a pedir credenciais se a sessão
  expirar de vez ou for revogada no Supabase.
- As gravações locais continuam a acontecer em modo online, pelo que um
  encontro em curso sobrevive a uma falha de rede.
- **Configuração → Desligar neste dispositivo** volta ao modo local sem
  tocar no que está na conta.

## 5. Cópias de segurança

A cópia JSON contém tudo: encontros, perfis, competições, avaliações de
eficácia e preferências.

**Histórico → Dados e segurança → Exportar JSON.**

Recomendação: exportar depois de cada competição e antes de restaurar ou
carregar a demonstração. O CSV serve para análise em folha de cálculo; não
serve para restaurar.

Restaurar substitui **todos** os dados atuais e pede confirmação.

---

## 6. Resolução de problemas

| Sintoma | Causa provável | Resolução |
| --- | --- | --- |
| Página em branco ao abrir `index.html` com duplo clique | Módulos ES não carregam de `file://` | Usar `npm run dev`. |
| Alterações ao código não aparecem | Service worker a servir a versão em cache | Em local não é registado; se vier de uma visita anterior, limpar os dados do site. Em produção, incrementar `CACHE` em `sw.js`. |
| 404 ao recarregar numa rota | Não deve acontecer: as rotas são por fragmento | Confirmar que o URL tem `#/`. |
| `Não foi possível iniciar sessão` | URL ou chave errados, utilizador não confirmado, RLS mal configurada | Reconfirmar o ponto 4.1. |
| `Não sincronizado` | Conflito de versões: outro dispositivo gravou entretanto | Exportar JSON, recarregar, autenticar e reconciliar. |
| `Não foi possível guardar neste navegador` | `localStorage` cheio ou bloqueado (navegação privada) | Exportar JSON e libertar espaço; não usar janela privada. |
| Ícones em falta | `assets/` não gerado | `node tools/make-icons.mjs`. |

---

## 7. Lista de verificação antes de usar em competição

- [ ] `npm run check` passa.
- [ ] A aplicação abre no URL publicado, sem erros na consola.
- [ ] Instalada no ecrã principal do telemóvel.
- [ ] Testada em **modo avião**: abre, regista pontos e guarda.
- [ ] As competições da época estão criadas.
- [ ] O perfil próprio está preenchido (condiciona as recomendações).
- [ ] Cópia JSON exportada e guardada fora do telemóvel.
- [ ] Confirmado o regulamento da prova quanto à consulta de dispositivos
      durante o encontro.
