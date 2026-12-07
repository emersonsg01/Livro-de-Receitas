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

## Testes

```bash
npm test               # unitários (Vitest)
npx supabase test db   # banco e regras de acesso (pgTAP)
npm run test:e2e       # ponta a ponta (Playwright)
```

## Autoria

Desenvolvido por [Tesseract Studio / Emerson de Souza Gonçalves](https://portifolio-henna-omega.vercel.app/).
