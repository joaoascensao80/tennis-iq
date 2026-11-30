# Tennis IQ 1.0 — versão candidata a publicação

## Experimentar
Extrair todos os ficheiros. Abrir index.html num navegador de computador normal, ou servir a pasta por HTTP. A pré-visualização do ChatGPT pode bloquear JavaScript. O modo local começa vazio e guarda apenas no navegador. Não introduzir dados reais antes de configurar o modo online se pretender sincronização.

## Publicar com acesso privado
1. Criar um projeto em https://supabase.com/dashboard. Escolher uma região europeia, se disponível.
2. No SQL Editor, executar schema.sql uma única vez num projeto novo. A tabela guarda uma linha JSON por utilizador. As políticas RLS restringem a leitura e escrita ao proprietário.
3. Em Authentication > Users, criar a própria conta com email e palavra-passe forte, confirmada. Desativar novos registos públicos nas opções de autenticação. Não criar outros utilizadores.
4. Em config.js, preencher url com o Project URL e key com a chave pública publishable (ou anon legacy). Nunca usar service_role, secret key ou a palavra-passe. A chave pública é visível no código por desenho; a segurança depende das políticas RLS e da autenticação.
5. Criar um repositório privado no GitHub e carregar index.html e config.js (README e schema podem ficar no repositório, mas não contêm credenciais). Em Vercel, importar o repositório como projeto Other, sem comando de build e com diretório de saída raiz. Publicar primeiro para teste.
6. Abrir o URL HTTPS no Safari e iniciar sessão. Criar um encontro de teste, selecionar competição, registar jogos, validar uma tática e guardar. Abrir noutro navegador, autenticar e confirmar que os dados reaparecem. Testar acesso sem sessão. Confirmar no Supabase que RLS está ativa. Apagar o encontro de teste.
7. No Safari, usar Partilhar > Adicionar ao ecrã principal. É um atalho web, não uma PWA offline completa.

## Operação
O modo online grava alterações em fila, com controlo de versão para evitar sobrescrever silenciosamente alterações de outro dispositivo. Esperar pela indicação Guardado online antes de fechar ou trocar de dispositivo. Se houver erro, exportar JSON antes de recarregar; reconciliar manualmente com a versão online. A sessão fica em memória e requer novo login após recarregar; a renovação automática de sessão e a sincronização offline não estão implementadas. Não usar os dois dispositivos simultaneamente. Exportar backups regulares. O CSV inclui competição.

## Competições
As quatro iniciais são X Edição All Around, Masters X Edição All Around, Torneio ENS288 e Amigável. Configuração permite criar, renomear e arquivar. A edição do nome atualiza também os encontros anteriores. Registos importados sem competição ficam por classificar e podem ser editados. 

## Validação e limites
Sintaxe JavaScript verificada com node --check. A execução no Chromium de teste foi bloqueada pela política do ambiente; não houve teste completo de interface, autenticação ou integração real com Supabase. Esta versão candidata reutiliza o HTML anterior, acrescenta competições, 12 padrões, validação, memória por adversário, revisão tática e persistência online. O perfil próprio condiciona parcialmente as recomendações. As regras são heurísticas. Não inventa sequências ao editar um marcador, mas o registo de um set manual não contém os jogos individuais. Não inclui PWA offline, renovação de token, autenticação multifator ou aprendizagem estatística avançada. Testar antes de usar em competição e confirmar regras de consulta de dispositivos.

### Atualização 1.1: competições
Lista pendente no novo encontro e na edição. Usa + Nova competição para criar e selecionar imediatamente sem sair do formulário. Nomes repetidos são rejeitados (ignorando maiúsculas e espaços redundantes). Competições arquivadas continuam no histórico.
