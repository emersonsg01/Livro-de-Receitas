# Fase 5 — PWA, ilustrações, exclusão de conta e deploy

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar a v1: app instalável (PWA), ilustração padrão por categoria quando não há foto, exclusão da própria conta (LGPD), URL de exclusão de dados da Meta e guia de deploy.

**Architecture:** Manifesto e ícones pelo App Router (`app/manifest.ts`, `app/icon.png`, `app/apple-icon.png`), sem service worker (offline está fora da v1). Ilustrações em SVG inline que usam os tokens do tema (`var(--primary)` etc.), num componente único. Exclusão de conta por server action com a service role (`auth.admin.deleteUser`): as FKs já fazem `on delete set null` em receitas/fotos e `cascade` em profiles; antes disso, a action apaga as receitas não aprovadas do usuário, as fotos dele (linhas e arquivos) e a pasta `envios/<uid>/`. Callback de exclusão da Meta (`signed_request` HMAC-SHA256) + página de status.

**Tech Stack:** Next.js 16.5.1 (App Router), Supabase (Auth admin, Storage), sharp (gerar ícones), Vitest, Playwright, pgTAP.

**Spec:** `docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md` (§3 PWA, §8.3 ilustração padrão, §8.4 LGPD/Meta)

## Global Constraints

- Assinatura "Tesseract Studio / Emerson de Souza Gonçalves" (link https://portifolio-henna-omega.vercel.app/, `target="_blank" rel="noopener noreferrer"`) no rodapé de todas as páginas — já no layout raiz; as páginas novas herdam.
- Cores só de tokens (nas ilustrações também); contraste AA nos 6 temas.
- Chaves de servidor (service role, segredo da Meta) nunca com prefixo `NEXT_PUBLIC_`; nada de segredo em arquivo versionado.
- Textos em português do Brasil, claros e gentis.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Exclusão de conta pela metade** (falha no Storage ou no Auth): o usuário não pode ficar sem perfil mas com login, nem com receitas pendentes órfãs; repetir a exclusão termina o serviço.
2. **Exclusão por outra pessoa**: só o próprio usuário logado, com confirmação digitada; o callback da Meta só age com `signed_request` válido.
3. **Admin se excluindo**: recusado (a conta admin é única e criada por script).
4. **Receita aprovada de autor removido**: continua no ar com "autor removido", sem quebrar páginas, fila ou busca.
5. **Ilustração em todos os lugares sem foto** (cartão, receita, prato, início), legível nos 6 temas e com `alt`/`aria-hidden` corretos.

---

### Task 1: PWA (manifesto e ícones)

**Files:** Create `src/app/manifest.ts`, `scripts/gerar-icones.ts`, `src/app/icon.png`, `src/app/apple-icon.png`, `public/icones/icone-192.png`, `public/icones/icone-512.png`, `public/icones/icone-maskable-512.png`; Modify `src/app/layout.tsx` (`viewport.themeColor` claro/escuro, `appleWebApp`), `tests/e2e/inicio.spec.ts`.

- [ ] **Step 1: e2e**: `GET /manifest.webmanifest` → 200, `name` "Livro de Receitas", `display` "standalone", `start_url` "/", ícones 192 e 512 (um `maskable`) que respondem 200 como `image/png`; a página inicial tem `<link rel="manifest">` e `<meta name="theme-color">`.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** `scripts/gerar-icones.ts` desenha o ícone (panela/livro em SVG com as cores do tema Terracota) e grava os PNGs com sharp; rodar uma vez e versionar os PNGs.
- [ ] **Step 4:** e2e → PASS. Commit `feat: app instalável (PWA)`.

### Task 2: Ilustração padrão por categoria

**Files:** Create `src/components/receitas/IlustracaoCategoria.tsx`, `tests/unit/ilustracao.test.tsx`; Modify `CartaoReceita.tsx`, `CartaoPrato.tsx`, `src/app/receitas/[slug]/page.tsx`, `src/app/pratos/[slug]/page.tsx`, `src/styles/receitas.css`, `tests/e2e/qualidade.spec.ts`.

**Produces:** `<IlustracaoCategoria categoria={Categoria} titulo?: string />` — SVG inline por categoria (9: entrada, prato_principal, acompanhamento, sobremesa, bebida, pao, molho, lanche, sopa), traço e preenchimento só com `var(--primary)`, `var(--secondary)`, `var(--accent)`, `var(--surface-2)`; `role="img"` + `aria-label` "Ilustração: <categoria>" quando `titulo` é dado (página da receita), senão `aria-hidden`.

- [ ] **Step 1: testes**: unitário renderiza as 9 categorias (cada uma um SVG diferente, sem cor literal `#` no markup); e2e: receita sem foto mostra a ilustração em vez do emoji.
- [ ] **Step 2:** FAIL. **Step 3:** implementar e trocar o `EMOJI_CATEGORIA` nos 4 lugares. **Step 4:** PASS + contraste. Commit `feat: ilustrações por categoria`.

### Task 3: Excluir a própria conta

**Files:** Create `src/app/perfil/excluir/page.tsx`, `src/app/perfil/excluir/actions.ts`, `src/lib/conta/excluir.ts`, `tests/unit/excluir-conta.test.ts`, `tests/e2e/excluir-conta.spec.ts`; Modify `src/app/perfil/page.tsx` (link "Excluir minha conta"), `src/app/receitas/[slug]/page.tsx` e fila do painel ("autor removido"), `src/app/privacidade/page.tsx`, `src/app/termos/page.tsx`.

**Produces:** `excluirConta(uid: string, deps: { db: ClienteServico; log }) : Promise<void>` — em ordem, cada passo idempotente: (1) recusa se `papel = 'admin'`; (2) apaga receitas do usuário com status ≠ aprovada (as revisões pendentes inclusive); (3) apaga arquivos de `envios/<uid>/` e das fotos dele em `fotos/`; (4) apaga as linhas de `fotos_pratos` dele; (5) `auth.admin.deleteUser(uid)` (profiles em cascata; receitas aprovadas ficam com `autor_id = null`). Action `excluirMinhaConta(form)`: exige login e o texto "EXCLUIR" digitado; depois faz `signOut` e redireciona para `/?conta=excluida`.

- [ ] **Step 1: testes**: unitário de `excluirConta` com cliente falso (ordem dos passos, recusa admin, repetir depois de falha no passo 3 conclui); e2e: usuário com 1 receita aprovada, 1 pendente e 1 foto exclui a conta → volta deslogado com aviso; login falha; a aprovada continua pública com "autor removido"; a pendente e a foto sumiram.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. Commit `feat: exclusão da própria conta`.

### Task 4: Exclusão de dados da Meta

**Files:** Create `src/app/api/meta/exclusao-de-dados/route.ts`, `src/lib/conta/meta.ts`, `src/app/exclusao-de-dados/page.tsx`, `tests/unit/meta-signed-request.test.ts`, `tests/e2e/exclusao-de-dados.spec.ts`; Modify `src/app/privacidade/page.tsx`, `README.md`, `.env.example` (`META_APP_SECRET=`).

**Produces:** `lerSignedRequest(sr: string, segredo: string): { user_id: string } | null` (base64url, HMAC-SHA256, `algorithm` "HMAC-SHA256", comparação em tempo constante). `POST /api/meta/exclusao-de-dados` (form `signed_request`): acha o usuário pela identidade `facebook` com aquele `user_id`, chama `excluirConta`, responde `{ url: "<site>/exclusao-de-dados?codigo=<c>", confirmation_code: c }`; sem segredo configurado → 503; assinatura inválida → 400. `/exclusao-de-dados`: instruções (perfil → Excluir minha conta, ou e-mail) e, com `?codigo=`, "Pedido <c> recebido: seus dados foram apagados."

- [ ] **Step 1: testes**: unitário (válido, assinatura errada, algoritmo errado, base64 quebrado); e2e: a página pública mostra as instruções e o código.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS. Commit `feat: URL de exclusão de dados da Meta`.

### Task 5: Guia de deploy e verificação final

**Files:** Modify `README.md` (seção "Publicar (Vercel + Supabase)": criar projeto Supabase, `npx supabase link` + `npx supabase db push`, variáveis na Vercel, URLs de redirecionamento do Auth, Google e Meta (incluindo a URL de exclusão de dados), SMTP, `npm run admin:criar` apontando para o projeto, IA em produção — Claude, ou IA local acessível pelo servidor —, revisão jurídica dos textos), `tests/e2e/qualidade.spec.ts` (`/perfil/excluir` e `/exclusao-de-dados` no contraste e no celular).

- [ ] **Step 1:** páginas novas nos testes de qualidade.
- [ ] **Step 2:** `npm run lint`, `npm run typecheck`, `npx vitest run`, `npx supabase test db`, `npx playwright test`, `npm run build` → tudo verde.
- [ ] **Step 3:** commit `docs: guia de publicação e verificação final da Fase 5`.
