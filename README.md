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
2. **Facebook (Meta):** em [Meta for Developers](https://developers.facebook.com/) crie um app com *Login do Facebook*, use o mesmo URI de redirecionamento e informe as URLs públicas de `/privacidade` e de exclusão de dados.
3. Coloque os valores no arquivo `.env` da raiz (`SUPABASE_AUTH_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_GOOGLE_SECRET`, `SUPABASE_AUTH_FACEBOOK_CLIENT_ID`, `SUPABASE_AUTH_FACEBOOK_SECRET`) e reinicie com `npx supabase stop` seguido de `npx supabase start`.

## E-mails de confirmação e recuperação

Os links dos e-mails usam `token_hash` e são verificados em `/auth/confirm`, então funcionam em qualquer navegador ou aparelho. No ambiente local os modelos ficam em `supabase/templates/` (já configurados em `supabase/config.jsonc`). No Supabase em nuvem, copie o conteúdo de `confirmacao.html` e `recuperacao.html` para **Authentication → Email Templates** ("Confirm signup" e "Reset password").

## Textos legais

`/termos` e `/privacidade` têm um texto inicial em linguagem simples. **Revise antes de publicar**, de preferência com um advogado.

## Moderação

- Todo envio (receita, edição de receita aprovada e foto "Eu fiz!") entra como **pendente** e só aparece para o público depois de aprovado no painel `/admin`.
- O painel tem: fila de receitas (ordem "menos incertezas primeiro", filtro por lote e aprovação em lote só das receitas sem campos incertos, com confirmação), revisão com recusa por motivo, edição, ligação a um prato-mãe e junção de duas pendentes; fila de fotos; ingredientes (sinônimos, família, básico, mesclar); usuários.
- **Moderadores:** o admin promove em `/admin/usuarios` ("Tornar moderador"). Só o admin muda papéis e bloqueia; usuário bloqueado não envia receitas nem fotos.
- **Armazenamento:** as fotos enviadas vão para o bucket **privado** `envios` (só o dono e a moderação leem). Ao aprovar, o servidor copia a foto para o bucket **público** `fotos` e apaga o original. Os dois buckets são criados pela migração `20261207000006_moderacao.sql`, com limite de 5 MB e só JPG, PNG e WebP.

## Testes

```bash
npm test               # unitários (Vitest)
npx supabase test db   # banco e regras de acesso (pgTAP)
npm run test:e2e       # ponta a ponta (Playwright)
```

## Autoria

Desenvolvido por [Tesseract Studio / Emerson de Souza Gonçalves](https://portifolio-henna-omega.vercel.app/).
