# Livro de Receitas

App de receitas para navegador: busca por ingredientes que você tem em casa, as versões do
mesmo prato ao redor do mundo, envio de receitas (formulário, câmera ou páginas escaneadas
lidas por IA) e fotos de quem fez. Todo conteúdo enviado passa por moderação.

- Design: [`docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md`](docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md)
- Plano: [`docs/superpowers/plans/2026-12-07-livro-de-receitas.md`](docs/superpowers/plans/2026-12-07-livro-de-receitas.md)
- Esboço visual: [`docs/mockups/esboco-interface.html`](docs/mockups/esboco-interface.html)

## Como rodar (local)

Requisitos: Node 24+, Docker Desktop ligado.

```bash
npm install
npx supabase start          # sobe banco, auth e storage locais
cp .env.example .env.local  # preencha com os valores de `npx supabase status`
npm run dev                 # http://localhost:3000
```

## Login com Google e Facebook

Os botões já aparecem, mas só funcionam com credenciais reais:

1. **Google:** em [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crie um *ID do cliente OAuth* (Aplicativo da Web) com o URI de redirecionamento `http://127.0.0.1:54321/auth/v1/callback` (local) e o do seu projeto Supabase em produção.
2. **Facebook (Meta):** em [Meta for Developers](https://developers.facebook.com/) crie um app com *Login do Facebook*, use o mesmo URI de redirecionamento e informe a URL de `/privacidade`. Em **Configurações › Avançado › Exclusão de dados**, escolha *URL de retorno de chamada de solicitação de exclusão de dados* e informe `https://<seu-site>/api/meta/exclusao-de-dados` (a página de status para o usuário é `/exclusao-de-dados`).
3. Coloque os valores no arquivo `.env` da raiz (`SUPABASE_AUTH_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_GOOGLE_SECRET`, `SUPABASE_AUTH_FACEBOOK_CLIENT_ID`, `SUPABASE_AUTH_FACEBOOK_SECRET`) e reinicie com `npx supabase stop` seguido de `npx supabase start`. No `.env.local` do app, defina `META_APP_SECRET` com a chave secreta do app da Meta: é ela que valida o pedido de exclusão (sem ela o callback responde 503).

## E-mails de confirmação e recuperação

Os links dos e-mails usam `token_hash` e são verificados em `/auth/confirm`, então funcionam em qualquer navegador ou aparelho. No ambiente local os modelos ficam em `supabase/templates/` (já configurados em `supabase/config.jsonc`). No Supabase em nuvem, copie o conteúdo de `confirmacao.html` e `recuperacao.html` para **Authentication → Email Templates** ("Confirm signup" e "Reset password").

## Fotos das receitas do acervo

As receitas do acervo usam fotos do [Wikimedia Commons](https://commons.wikimedia.org/) com licença livre (CC0, domínio público, CC BY ou CC BY-SA; nunca NC/ND). A lista escolhida fica em `data/fotos-commons.json` (receita → arquivo do Commons). O script baixa cada foto, reduz para no máximo 1600 px, guarda no bucket `fotos` do projeto e grava o crédito (autor, licença e link), que aparece embaixo da foto na página da receita:

```bash
npm run fotos:commons              # aplica nas receitas sem foto (local ou, com o .env do projeto em nuvem, em produção)
npm run fotos:commons -- --forcar  # substitui também as que já têm foto
```

Se a capa for trocada depois (por exemplo, por uma foto de usuário), o banco apaga o crédito antigo sozinho.

## Excluir conta

Qualquer pessoa logada exclui a própria conta em **Perfil › Excluir minha conta** (`/perfil/excluir`, digitando EXCLUIR). Saem o cadastro, as fotos de pratos (e os arquivos), as receitas ainda não aprovadas e o acesso; as receitas já aprovadas continuam no ar como de “autor removido”. A conta do administrador não pode ser excluída por aí. Quem entrou pelo Facebook também pode pedir pela Meta (callback acima).

## Textos legais

`/termos`, `/privacidade` e `/exclusao-de-dados` têm um texto inicial em linguagem simples. **Revise antes de publicar**, de preferência com um advogado.

## Moderação

- Todo envio (receita, edição de receita aprovada e foto "Eu fiz!") entra como **pendente** e só aparece para o público depois de aprovado no painel `/admin`.
- O painel tem: fila de receitas (ordem "menos incertezas primeiro", filtro por lote e aprovação em lote só das receitas sem campos incertos, com confirmação), revisão com recusa por motivo, edição, ligação a um prato-mãe e junção de duas pendentes; fila de fotos; ingredientes (sinônimos, família, básico, mesclar); usuários.
- **Moderadores:** o admin promove em `/admin/usuarios` ("Tornar moderador"). Só o admin muda papéis e bloqueia; usuário bloqueado não envia receitas nem fotos.
- **Armazenamento:** as fotos enviadas vão para o bucket **privado** `envios` (só o dono e a moderação leem). Ao aprovar, o servidor copia a foto para o bucket **público** `fotos` e apaga o original. Os dois buckets são criados pela migração `20261207000006_moderacao.sql`, com limite de 5 MB e só JPG, PNG e WebP.

## Importar livros escaneados

1. Ponha as páginas em `receitas-escaneadas/<Nome do livro>/` (JPG, PNG, HEIC ou PDF; veja o LEIA-ME da pasta).
2. Configure uma IA no `.env.local`: `ANTHROPIC_API_KEY` (Claude) **ou** `IA_PROVEDOR=local` e `IA_LOCAL_MODELO` (LM Studio, Ollama etc.; passo a passo em "IA da extração").
3. Veja quanto vai custar antes de gastar:

   ```bash
   npm run importar -- --simular
   ```

4. Importe tudo, ou só um livro:

   ```bash
   npm run importar
   npm run importar -- --livro "Cozinha Baiana" --paralelo 2
   ```

- Cada página vira uma unidade com hash próprio. Rodar de novo **pula o que já foi concluído** e tenta de novo só as páginas que deram erro. Um mesmo arquivo copiado duas vezes também é pulado.
- `--paralelo` controla quantas páginas são lidas ao mesmo tempo. O padrão é 3 com o Claude e 1 com IA local.
- **Ctrl+C** termina as páginas em andamento e imprime o relatório parcial. Um segundo Ctrl+C sai na hora.
- O relatório mostra a IA usada, as páginas concluídas, as puladas e as com erro, os tokens e o custo (IA local não tem custo de API).
- As receitas entram como **pendentes**, com o lote do livro e a fonte ("Livro, p. N"), e aparecem na fila do `/admin`. A página escaneada fica no bucket privado `scans`; a foto do prato que a IA achar, recortada, fica como sugestão.
- Ingrediente que não existe no cadastro vira **sugestão**: a receita só pode ser aprovada depois que a moderação ligar a sugestão a um ingrediente ou criar um novo.
- Livros marcados como "não importar" no painel são ignorados.

## IA da extração

A mesma IA lê as páginas do importador e as fotos da câmera (botão "📷 Fotografar página" em `/adicionar`). Escolha **uma** opção no `.env.local`:

### Claude (padrão)

```env
ANTHROPIC_API_KEY=sk-ant-...
# opcional; padrão claude-opus-5-5
ANTHROPIC_MODELO=
```

- Crie a chave em <https://console.anthropic.com/> (Settings → API Keys). Ela fica só no servidor: nunca use o prefixo `NEXT_PUBLIC_`.
- Custo aproximado: US$ 4 por milhão de tokens de entrada e US$ 20 por milhão de saída. Uma página custa alguns centavos. Use `npm run importar -- --simular` para estimar antes.
- A câmera tem um limite por pessoa a cada 24 h: `EXTRACOES_DIA_POR_USUARIO` (padrão 10).

### IA local (LM Studio, Ollama ou outro servidor compatível com a API da OpenAI)

O modelo precisa ter **visão** (ler imagens).

**LM Studio**

1. Baixe um modelo com visão. Na busca, ele aparece com o ícone de olho e vem com um arquivo `mmproj`. Exemplos: Gemma 3/4 com visão, Qwen2.5-VL, ou o Bonsai 27B da lmstudio-community.
2. Carregue o modelo e abra a aba **Developer** → **Start Server** (porta 1234).
3. No `.env.local`:

   ```env
   IA_PROVEDOR=local
   IA_LOCAL_URL=http://localhost:1234/v1
   IA_LOCAL_MODELO=<identificador do modelo, como aparece no LM Studio>
   ```

**Ollama**

1. `ollama pull qwen2.5vl` (ou `ollama pull gemma3`).
2. O servidor já fica em `http://localhost:11434`.
3. No `.env.local`: `IA_PROVEDOR=local`, `IA_LOCAL_URL=http://localhost:11434/v1`, `IA_LOCAL_MODELO=qwen2.5vl`.

Outros servidores no formato da OpenAI funcionam igual. `IA_LOCAL_CHAVE` é para os que pedem chave.

Observações sobre a IA local:

- Não tem custo de API. O importador usa 1 página por vez (`--paralelo` muda isso).
- Modelos pequenos erram mais: trocam números, pulam passos, inventam ingredientes. Nada vai ao ar sem a moderação revisar, e os campos que a IA marca como incertos aparecem destacados.
- Se o modelo não aceitar o formato estruturado (`json_schema`), o app tenta de novo pedindo JSON comum.
- Num site publicado, a IA local precisa rodar num computador que o servidor do site consiga acessar.

### IA simulada (testes)

`IA_SIMULADA=1` devolve sempre a mesma receita, sem chamar IA nenhuma. Os testes de ponta a ponta usam esse modo. Ele é ignorado em produção. Se você já tiver um `npm run dev` aberto, rode-o com `IA_SIMULADA=1` antes do `npm run test:e2e`.

## Publicar (Vercel + Supabase)

Nada disso está ligado ainda: o projeto roda localmente. Para colocar no ar:

1. **Banco (Supabase em nuvem).** Crie um projeto em [supabase.com](https://supabase.com/dashboard). Na raiz do repositório:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-do-projeto>
   npx supabase db push        # aplica supabase/migrations (tabelas, regras de acesso, buckets)
   ```
   O acervo inicial vem dos arquivos de seed (`supabase/seed.sql` e `supabase/seeds/`), que o `db push` não roda. Depois, as fotos do acervo: `npm run fotos:commons` com as variáveis do projeto em nuvem. Para levá-lo, use `npx supabase db push --include-seed` uma única vez.
2. **Site (Vercel).** Importe o repositório em [vercel.com/new](https://vercel.com/new) (framework Next.js, sem mudar os comandos). Em **Settings › Environment Variables**, cadastre:
   - `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase › Project Settings › API);
   - `SUPABASE_SERVICE_ROLE_KEY` (mesma tela; **nunca** com prefixo `NEXT_PUBLIC_`);
   - `NEXT_PUBLIC_SITE_URL` (ex.: `https://livro-de-receitas.vercel.app`);
   - `META_APP_SECRET` (se usar login pelo Facebook);
   - a IA da câmera (abaixo) e, se quiser, `EXTRACOES_DIA_POR_USUARIO`.
3. **Auth.** Em Supabase › Authentication › URL Configuration: *Site URL* = o endereço do site; em *Redirect URLs* adicione `https://<seu-site>/auth/callback`. Copie os modelos de e-mail (seção “E-mails de confirmação e recuperação”).
4. **Google e Meta.** Siga “Login com Google e Facebook”, trocando os endereços locais pelos de produção: o redirecionamento OAuth é `https://<ref>.supabase.co/auth/v1/callback`; na Meta, informe também `https://<seu-site>/privacidade` e a URL de exclusão de dados `https://<seu-site>/api/meta/exclusao-de-dados`. As chaves vão em Supabase › Authentication › Providers.
5. **E-mail (SMTP).** O envio padrão do Supabase tem limite baixo por hora. Para uso real, configure um SMTP próprio em Authentication › Emails › SMTP Settings (Resend, SendGrid, Amazon SES…).
6. **Administrador.** Com as variáveis do projeto em nuvem no ambiente (ou num `.env.local` temporário), rode `npm run admin:criar`. A senha provisória é `ADMIN_SENHA_INICIAL` e precisa ser trocada no primeiro acesso.
7. **IA em produção.** A câmera roda no servidor da Vercel, então ele precisa alcançar a IA: use Claude (`ANTHROPIC_API_KEY`) ou uma IA local publicada num endereço acessível pela internet (`IA_PROVEDOR=local`, `IA_LOCAL_URL`, de preferência com `IA_LOCAL_CHAVE`). Um LM Studio em `localhost` no seu computador **não** é visto pela Vercel. A leitura pode levar até 2 minutos (`maxDuration` da página `/adicionar`). O importador de livros (`npm run importar`) roda na sua máquina, apontando para o projeto em nuvem.
8. **Textos legais.** Revise `/termos`, `/privacidade` e `/exclusao-de-dados` antes de abrir ao público, de preferência com um advogado.

## Testes

```bash
npm test               # unitários (Vitest)
npx supabase test db   # banco e regras de acesso (pgTAP)
npm run test:e2e       # ponta a ponta (Playwright)
```

O Playwright sobe o `npm run dev` com `IA_SIMULADA=1` e `META_APP_SECRET=e2e-meta-segredo`. Se já houver um servidor de desenvolvimento aberto na porta 3000, ele é reaproveitado: abra-o com essas duas variáveis ou feche-o antes.

## Autoria

Desenvolvido por [Tesseract Studio / Emerson de Souza Gonçalves](https://portifolio-henna-omega.vercel.app/).
