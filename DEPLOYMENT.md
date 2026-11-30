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
`55 verificações passaram.`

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

## 4. Modo online com Supabase (opcional)

Por omissão a aplicação funciona em **modo local**: os dados ficam apenas no
navegador onde foram introduzidos. O modo online acrescenta sincronização
privada entre dispositivos.

### 4.1 Criar o projeto

1. Criar um projeto em <https://supabase.com/dashboard>, de preferência numa
   região europeia.
2. No **SQL Editor**, executar uma única vez o conteúdo de
   `supabase/schema.sql`. Cria a tabela `tennis_state` e as políticas RLS que
   restringem leitura e escrita ao proprietário da linha.
3. Em **Authentication → Users**, criar a conta própria com email e
   palavra-passe forte, e confirmá-la.
4. Em **Authentication → Providers / Sign-ups**, **desativar novos registos
   públicos**. Sem isto, qualquer pessoa pode criar conta no projeto.

### 4.2 Configurar a aplicação

Em `config.js`:

```js
window.TENNIS_CONFIG = {
  url: 'https://xxxxxxxxxxxx.supabase.co',
  key: 'a-chave-publica-publishable-ou-anon',
};
```

- `url` é o **Project URL**.
- `key` é a chave **publishable** (ou `anon` legada).
- **Nunca** a `service_role`, uma *secret key* ou a palavra-passe.

A chave pública é visível no código por desenho. A segurança depende das
políticas RLS e da autenticação, não do segredo da chave.

### 4.3 Validar

1. Abrir o URL HTTPS publicado. Deve aparecer o ecrã **Acesso privado**.
2. Autenticar. O cabeçalho deve passar a `Ligado · dados privados`.
3. Criar um encontro de teste e esperar por `Guardado online`.
4. Abrir noutro navegador, autenticar, confirmar que os dados aparecem.
5. Abrir sem sessão e confirmar que nada é visível.
6. No Supabase, confirmar que RLS está ativa na tabela.
7. Apagar o encontro de teste.

### 4.4 Operação

- **Esperar pela indicação `Guardado online`** antes de fechar ou trocar de
  dispositivo.
- Em caso de erro de sincronização, a aplicação bloqueia novas gravações
  remotas e avisa. **Exportar JSON antes de recarregar**, e depois reconciliar
  manualmente.
- Não usar dois dispositivos em simultâneo no mesmo encontro.
- A sessão fica em memória: recarregar a página obriga a autenticar de novo.
  A renovação automática do token não está implementada.
- As gravações locais continuam a acontecer em modo online, pelo que um
  encontro em curso sobrevive a uma falha de rede.

---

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
