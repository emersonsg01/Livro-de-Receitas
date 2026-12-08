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

## Testes

```bash
npm test               # unitários (Vitest)
npx supabase test db   # banco e regras de acesso (pgTAP)
npm run test:e2e       # ponta a ponta (Playwright)
```

## Autoria

Desenvolvido por [Tesseract Studio / Emerson de Souza Gonçalves](https://portifolio-henna-omega.vercel.app/).
