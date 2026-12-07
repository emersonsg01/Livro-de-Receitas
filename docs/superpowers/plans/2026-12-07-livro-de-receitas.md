# Livro de Receitas — Plano de Construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir o app de receitas para navegador descrito no design, em 5 fases. Cada fase entrega um software que funciona e pode ser testado.

**Architecture:** Next.js (App Router, TypeScript) na Vercel, com Supabase (Postgres + Auth + Storage). As regras de acesso ficam no banco (RLS), e as rotas protegidas passam por "portões" no middleware. A extração de receitas por IA (Claude, com visão) roda só no servidor. A interface usa tokens CSS para os 3 temas × claro/escuro.

**Tech Stack:** Node 24 · Next.js 16 · React 19 · TypeScript · Tailwind CSS v4 (consumindo os tokens) · `@supabase/ssr` + `@supabase/supabase-js` · Supabase CLI (local, via Docker) · zod · `country-state-city` + `i18n-iso-countries` · Vitest + Testing Library · Playwright · pgTAP (`supabase test db`) · `@anthropic-ai/sdk` (Fase 4).

**Spec:** `docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md` · Referência visual: `docs/mockups/esboco-interface.html`

---

## Roteiro de fases

Cada fase ganha seu próprio plano detalhado quando chegar a vez dela. Assim cada plano parte do código que já existe. **Este documento detalha só a Fase 1.**

| Fase | Entrega (o que dá para usar ao final) | Seções do design |
|---|---|---|
| **1. Fundação** | O app abre com os 3 temas e os modos claro/escuro. Login por Google, Meta e e-mail. O cadastro completa o perfil com país/estado/cidade e exige 13 anos ou mais. Termos e privacidade publicados. O admin existe e é obrigado a trocar a senha no primeiro acesso. Página de perfil com troca de senha e tema. | 5, 8.1 (profiles e referências), 8.4, 8.7 |
| **2. Receitas e busca** | Tabelas de pratos, receitas e ingredientes (com sinônimos e famílias), com algumas receitas de exemplo. Busca por ingredientes ordenada por porcentagem, com "faltando até N", e filtros. Páginas da receita e do prato pelo mundo (com mapa). Página inicial completa. | 8.1, 8.2, 8.6 |
| **3. Envio e moderação** | Formulário "Adicionar receita". Fotos "Eu fiz!". Tudo entra como pendente. Painel admin com fila, aprovar/rejeitar, aprovação em lote, edição de receita aprovada via `revisao_de`, juntar receitas, mesclar ingredientes e gestão de usuários. | 8.1, 8.5 |
| **4. Extração por IA** | Módulo de extração (Claude, com visão) com campos incertos, preparo reescrito, recorte da foto e páginas que continuam na seguinte. Câmera no app com o formulário já preenchido e limite diário por usuário. Importador em lote `npm run importar`, retomável, com `--simular` e relatório de custo. Bucket privado `scans`. | 8.3 |
| **5. Acabamento e publicação** | PWA instalável. Ilustrações padrão por categoria. Excluir conta e URL de exclusão de dados da Meta. Polimento de efeitos e texturas e auditoria de contraste nos 6 temas. Deploy na Vercel + Supabase em nuvem e provedores OAuth em produção. | 8.4, 8.7, 8.8 |

---

## Global Constraints

- Idioma da interface: português (pt-BR). Os textos de copy deste plano são finais.
- Rodapé em **todas** as rotas (no `app/layout.tsx`): `© {ano dinâmico} ` seguido do link `Tesseract Studio / Emerson de Souza Gonçalves` → `https://portifolio-henna-omega.vercel.app/`, com `target="_blank" rel="noopener noreferrer"`. Também `<meta name="author" content="Tesseract Studio / Emerson de Souza Gonçalves">`.
- README tem a seção `## Autoria` com o mesmo link.
- Cores **só** pelos tokens (`--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--muted`, `--primary`, `--primary-ink`, `--secondary`, `--accent`, `--shadow`, `--glass`). Nenhum hex fixo em componente, exceto nas amostras de cor do seletor de tema.
- Temas: `terracota` (padrão), `ervas`, `especiarias`. Aparência: `claro` | `escuro` | `auto` (padrão `auto`).
- Contraste WCAG AA nos 6 temas. Com `prefers-reduced-motion: reduce`, nenhuma animação.
- Chaves secretas (`SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`) só no servidor e nunca com prefixo `NEXT_PUBLIC_`.
- E-mail do admin inicial: `emerson_souza.goncalves@outlook.com`. A senha inicial vem de `ADMIN_SENHA_INICIAL` no `.env.local` e **não** é commitada.
- Idade mínima: 13 anos completos na data de hoje (comparação só de datas, sem horário).
- Senhas definidas pelo usuário: no mínimo 8 caracteres (validado no app).

## Review Focus

1. **Login social sem perfil completo tentando pular etapas:** quem entra pelo Google e digita `/perfil` direto na barra de endereço tem que ir para `/completar-perfil`, inclusive em server actions. → teste e2e na Task 6.
2. **Mesmo e-mail no Google e no cadastro por e-mail:** tem que existir um único `profiles` por usuário, e o trigger não pode quebrar nem duplicar. → teste pgTAP na Task 3.
3. **"Piscada" de tema:** quem usa modo escuro não pode ver a página clara por um instante ao carregar. Os atributos têm que estar no `<html>` antes da primeira pintura. → teste e2e na Task 2.
4. **Aniversário de 13 anos exatamente hoje:** é aceito. Um dia antes, é bloqueado. O fuso horário não pode mudar o resultado. → testes unitários e pgTAP nas Tasks 3 e 6.
5. **Troca obrigatória de senha:** reusar a senha provisória é rejeitado. Recarregar a página no meio da troca mantém o portão. Depois da troca, a sessão continua válida. → teste e2e na Task 7.

---

## Estrutura de arquivos (Fase 1)

```
src/
  app/
    layout.tsx                 # fontes, script de tema, Cabecalho, Assinatura
    page.tsx                   # início provisório (hero + busca desativada) até a Fase 2
    globals.css                # importa temas.css e texturas.css; Tailwind v4 @theme ligado aos tokens
    entrar/page.tsx            # login: Google, Meta, e-mail/senha
    cadastro/page.tsx          # cadastro por e-mail + aceite de termos
    auth/callback/route.ts     # troca o code OAuth/e-mail por sessão
    completar-perfil/page.tsx  # + actions.ts
    trocar-senha/page.tsx      # + actions.ts
    perfil/page.tsx            # dados, trocar senha, tema
    termos/page.tsx
    privacidade/page.tsx
  styles/
    temas.css                  # 6 blocos de tokens (valores do esboço)
    texturas.css               # grão, linho, onda, utilitários de efeitos
  lib/
    tema/tema.ts               # tipos + resolverModo + chaves de armazenamento
    tema/script-tema.ts        # string do script inline anti-piscada
    supabase/client.ts | server.ts | admin.ts
    portoes.ts                 # destinoPortao() — função pura
    perfil/validacao.ts        # perfilSchema, temIdadeMinima, senhaSchema
  components/
    Assinatura.tsx  Cabecalho.tsx
    tema/SeletorTema.tsx  tema/BotaoModo.tsx  tema/ProvedorTema.tsx
    perfil/SeletorLocal.tsx    # país → estado → cidade
  middleware.ts                # renova a sessão + aplica destinoPortao
supabase/
  config.toml                  # auth: google, facebook, confirmação de e-mail
  migrations/20261207000001_referencias.sql
  migrations/20261207000002_profiles.sql
  seed.sql                     # continentes, países e regiões do Brasil
  tests/profiles.test.sql      # pgTAP
scripts/
  gerar-seed-paises.ts         # gera o trecho de países do seed a partir de i18n-iso-countries
  criar-admin.ts               # cria o admin com a senha provisória
tests/
  unit/*.test.ts               # Vitest
  e2e/*.spec.ts                # Playwright
.env.example
README.md
```

---

## FASE 1 — Fundação

### Task 1: Projeto Next.js com ferramentas de teste

**Files:**
- Create: projeto via `create-next-app` na raiz; `vitest.config.ts`; `playwright.config.ts`; `tests/unit/sanidade.test.ts`; `tests/e2e/inicio.spec.ts`; `.env.example`; `README.md`
- Preserve: `receitas-escaneadas/`, `docs/`

**Interfaces:**
- Produces: scripts `npm run dev`, `npm test` (Vitest), `npm run test:e2e` (Playwright), `npm run lint`, `npm run typecheck`. O alias `@/` aponta para `src/`.

- [ ] **Step 1: Criar o projeto** em uma pasta temporária e mover para a raiz (a raiz já tem `docs/` e `receitas-escaneadas/`): `npx create-next-app@latest app-tmp --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm`. Em seguida, mover o conteúdo de `app-tmp/` para a raiz, sem sobrescrever `docs/` e `receitas-escaneadas/`.
- [ ] **Step 2: Instalar dev deps:** `vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @playwright/test`, e depois `npx playwright install chromium`.
- [ ] **Step 3: Escrever os testes de sanidade**

```ts
// tests/unit/sanidade.test.ts
import { expect, test } from "vitest";
test("vitest roda", () => expect(1 + 1).toBe(2));
```
```ts
// tests/e2e/inicio.spec.ts
import { test, expect } from "@playwright/test";
test("página inicial abre", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Livro de Receitas/);
});
```

- [ ] **Step 4: Rodar** `npm test`, que deve passar. Rodar `npm run test:e2e`, que deve falhar porque o título ainda é o padrão do Next.
- [ ] **Step 5: Ajustar `metadata.title`** em `src/app/layout.tsx` para `{ default: "Livro de Receitas", template: "%s · Livro de Receitas" }`. Configurar `playwright.config.ts` com `webServer: { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true }`.
- [ ] **Step 6: Rodar** `npm test && npm run test:e2e`. Os dois devem passar.
- [ ] **Step 7: Criar o `.env.example`** com as chaves vazias: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SENHA_INICIAL`, `SUPABASE_AUTH_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_GOOGLE_SECRET`, `SUPABASE_AUTH_FACEBOOK_CLIENT_ID`, `SUPABASE_AUTH_FACEBOOK_SECRET`. Escrever o README com: o que é o app, como rodar (`npx supabase start`, `npm run dev`) e a seção `## Autoria` (ver Global Constraints). Garantir que `.env*.local` está no `.gitignore`.
- [ ] **Step 8: Commit** com `chore: projeto Next.js com Vitest e Playwright`.

---

### Task 2: Temas, modo claro/escuro, cabeçalho e assinatura

**Files:**
- Create: `src/styles/temas.css`, `src/styles/texturas.css`, `src/lib/tema/tema.ts`, `src/lib/tema/script-tema.ts`, `src/components/tema/ProvedorTema.tsx`, `src/components/tema/SeletorTema.tsx`, `src/components/tema/BotaoModo.tsx`, `src/components/Cabecalho.tsx`, `src/components/Assinatura.tsx`
- Modify: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`
- Test: `tests/unit/tema.test.ts`, `tests/e2e/tema.spec.ts`

**Interfaces:**
- Produces:
  - `type Tema = "terracota" | "ervas" | "especiarias"`; `type Aparencia = "claro" | "escuro" | "auto"`; `type Modo = "claro" | "escuro"`
  - `TEMAS: readonly Tema[]`, `TEMA_PADRAO: Tema = "terracota"`, `APARENCIA_PADRAO: Aparencia = "auto"`
  - `CHAVE_TEMA = "lr-tema"`, `CHAVE_APARENCIA = "lr-aparencia"` (localStorage e cookie com os mesmos nomes)
  - `resolverModo(aparencia: Aparencia, sistemaEscuro: boolean): Modo`
  - `normalizarTema(v: unknown): Tema` e `normalizarAparencia(v: unknown): Aparencia` (valor inválido → padrão)
  - `useTema(): { tema: Tema; aparencia: Aparencia; modo: Modo; setTema(t: Tema): void; setAparencia(a: Aparencia): void }` (via `ProvedorTema`)
  - O `<html>` recebe `data-tema` e `data-modo`. `ProvedorTema` aceita a prop opcional `aoMudar?: (p: { tema: Tema; aparencia: Aparencia }) => void`, que a Task 7 usa para salvar no perfil.

- [ ] **Step 1: Escrever os testes unitários**

```ts
// tests/unit/tema.test.ts
import { describe, expect, test } from "vitest";
import { resolverModo, normalizarTema, normalizarAparencia } from "@/lib/tema/tema";
describe("resolverModo", () => {
  test("claro fixo", () => expect(resolverModo("claro", true)).toBe("claro"));
  test("escuro fixo", () => expect(resolverModo("escuro", false)).toBe("escuro"));
  test("auto segue o sistema", () => {
    expect(resolverModo("auto", true)).toBe("escuro");
    expect(resolverModo("auto", false)).toBe("claro");
  });
});
test("valores inválidos voltam ao padrão", () => {
  expect(normalizarTema("roxo")).toBe("terracota");
  expect(normalizarAparencia(null)).toBe("auto");
});
```

- [ ] **Step 2: Rodar** `npm test -- tema`. Deve falhar porque o módulo ainda não existe.
- [ ] **Step 3: Implementar `src/lib/tema/tema.ts`** com as assinaturas da seção Interfaces.
- [ ] **Step 4: Rodar** `npm test -- tema`. Deve passar.
- [ ] **Step 5: Escrever os tokens e texturas.** Em `temas.css`, criar os 6 blocos `[data-tema="…"][data-modo="…"]` com os **valores exatos** do esboço (`docs/mockups/esboco-interface.html`, seção "DIREÇÕES VISUAIS"), além de `--grain-op`, `--glass`, `--brilho` e `color-scheme` por modo. Em `texturas.css`, criar as classes `.linho`, `.onda`, o grão do `body::before`/`::after` e o bloco `prefers-reduced-motion` do esboço. Em `globals.css`, expor os tokens ao Tailwind v4 com `@theme inline { --color-bg: var(--bg); --color-primary: var(--primary); … }`.
- [ ] **Step 6: Script anti-piscada.** `script-tema.ts` exporta uma string de IIFE que lê `localStorage` (e, se não houver, o cookie), aplica `normalizar*` e `resolverModo` com `matchMedia('(prefers-color-scheme: dark)')`, e grava `data-tema`/`data-modo` em `document.documentElement`. Ele é inserido em `layout.tsx` como `<script dangerouslySetInnerHTML>` **dentro do `<head>`**, antes de qualquer CSS de corpo. O `<html>` leva `suppressHydrationWarning`.
- [ ] **Step 7: Componentes.** `ProvedorTema` (client) guarda o estado, grava no localStorage e no cookie (`max-age` de 1 ano), escuta mudanças do `matchMedia` quando está em `auto` e aplica a transição circular com `document.startViewTransition` (se existir e não houver reduced-motion), igual ao esboço. `SeletorTema` é o botão com amostra cônica que abre o menu com 3 opções de tema (nomes e subtítulos do esboço) e o segmento "☀️ Claro / 🌙 Escuro / 🖥️ Auto". Ele fecha com Esc ou clique fora e tem `aria-expanded`. `BotaoModo` é a chave sol/lua que alterna entre claro e escuro. `Cabecalho` reúne o logo "🍲 Livro de *Receitas*", os links (Explorar, Pratos pelo mundo e Adicionar receita, desativados até as Fases 2 e 3), `SeletorTema`, `BotaoModo` e o avatar ou o link "Entrar". `Assinatura` segue as Global Constraints. `page.tsx` mostra o hero do esboço (vapor, manchas e padrão), com a busca visível mas desativada e a nota "em breve".
- [ ] **Step 8: Escrever o teste e2e**

```ts
// tests/e2e/tema.spec.ts
import { test, expect } from "@playwright/test";
test("modo escuro do sistema aplica antes da pintura", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-modo", "escuro");
});
test("tema escolhido persiste após recarregar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Escolher tema" }).click();
  await page.getByRole("button", { name: /Ervas Frescas/ }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "ervas");
});
test("rodapé tem a assinatura com link em nova aba", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Tesseract Studio / Emerson de Souza Gonçalves" });
  await expect(link).toHaveAttribute("href", "https://portifolio-henna-omega.vercel.app/");
  await expect(link).toHaveAttribute("target", "_blank");
});
```

- [ ] **Step 9: Rodar** `npm run test:e2e -- tema`. Os 3 testes devem passar.
- [ ] **Step 10: Commit** com `feat: temas com modo claro/escuro, cabeçalho e assinatura`.

---

### Task 3: Banco local, referências geográficas e perfis (com RLS)

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261207000001_referencias.sql`, `supabase/migrations/20261207000002_profiles.sql`, `supabase/seed.sql`, `scripts/gerar-seed-paises.ts`, `supabase/tests/profiles.test.sql`

**Interfaces:**
- Produces (SQL):
  - `continentes(id smallint pk, nome text unique)`. São 7: África, América do Norte, América do Sul, Antártida, Ásia, Europa, Oceania. América Central fica dentro de América do Norte.
  - `paises(id serial pk, codigo char(2) unique, nome text, continente_id smallint fk)`
  - `regioes(id serial pk, pais_id int fk, nome text, unique(pais_id, nome))`. Seed inicial: as 5 regiões do Brasil. Outras regiões entram na Fase 4, quando a IA precisar.
  - `type papel_usuario as enum ('usuario','moderador','admin')`, `type tema_app as enum ('terracota','ervas','especiarias')`, `type aparencia_app as enum ('claro','escuro','auto')`
  - `profiles(user_id uuid pk fk auth.users on delete cascade, nome text, sobrenome text, data_nascimento date, pais_codigo char(2) fk paises(codigo), estado text, cidade text, papel papel_usuario not null default 'usuario', precisa_trocar_senha boolean not null default false, foto_perfil text, tema tema_app not null default 'terracota', aparencia aparencia_app not null default 'auto', aceite_termos_em timestamptz, criado_em timestamptz not null default now())`
  - `perfil_completo(p profiles) returns boolean`: verdadeiro quando nome, sobrenome, data_nascimento, pais_codigo, estado, cidade e aceite_termos_em estão preenchidos.
  - `tem_idade_minima(nasc date, hoje date default current_date) returns boolean`: `nasc <= hoje - interval '13 years'`.
  - `eh_moderador() returns boolean`: o usuário atual é `moderador` ou `admin` (security definer, `stable`).
  - Trigger `ao_criar_usuario` em `auth.users` → `insert into profiles(user_id) … on conflict do nothing`. Se `raw_user_meta_data` tiver `aceite_termos_em`, ele é copiado.
  - Trigger `proteger_profiles` (before update): quem não é admin não pode mudar `papel` nem `precisa_trocar_senha`. `data_nascimento` não nula precisa passar em `tem_idade_minima`, senão sobe a exceção `'idade_minima'`.
  - Função `marcar_senha_trocada()` security definer: põe `precisa_trocar_senha = false` no usuário atual.
  - RLS: o próprio usuário faz `select` e `update` na própria linha. `eh_moderador()` faz `select` em todas. As referências têm leitura pública.

- [ ] **Step 1: Iniciar e subir o Supabase local:** `npx supabase init` e depois `npx supabase start`, com o Docker ligado. Copiar a URL, a anon key e a service key para o `.env.local`.
- [ ] **Step 2: Escrever o teste pgTAP (deve falhar)**

```sql
-- supabase/tests/profiles.test.sql
begin;
select plan(9);
-- cria dois usuários de teste
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000001','a@teste.local'),
  ('00000000-0000-0000-0000-000000000002','b@teste.local');
select is((select count(*) from profiles where user_id in
  ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002'))::int, 2,
  'trigger cria um perfil por usuário');
-- trigger idempotente (Review Focus 2)
select lives_ok($$ insert into profiles(user_id) values ('00000000-0000-0000-0000-000000000001') on conflict do nothing $$,
  'perfil duplicado não quebra');
select ok(tem_idade_minima('2013-12-07','2026-12-07'), '13 anos exatamente hoje: aceita');
select ok(not tem_idade_minima('2013-12-08','2026-12-07'), 'faltando um dia: bloqueia');
-- RLS como usuário A
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*) from profiles)::int, 1, 'usuário só vê o próprio perfil');
select throws_ok($$ update profiles set papel='admin' where user_id=auth.uid() $$, null, 'não pode se promover');
select throws_ok($$ update profiles set data_nascimento=current_date - interval '5 years' where user_id=auth.uid() $$,
  'idade_minima', 'menor de 13 bloqueado no banco');
select lives_ok($$ select marcar_senha_trocada() $$, 'marcar_senha_trocada funciona');
select is((select count(*) from profiles where user_id='00000000-0000-0000-0000-000000000002')::int, 0,
  'não enxerga perfil alheio');
select * from finish();
rollback;
```

- [ ] **Step 3: Rodar** `npx supabase test db`. Deve falhar porque as tabelas ainda não existem.
- [ ] **Step 4: Escrever as duas migrações** conforme a seção Interfaces. O `throws_ok` de promoção espera qualquer erro vindo do trigger `proteger_profiles` (mensagem `'sem_permissao'`).
- [ ] **Step 5: Gerar o seed.** `scripts/gerar-seed-paises.ts` (rodar com `npx tsx`) usa `i18n-iso-countries` (nomes em `pt`) e um mapa de código → continente embutido no script. A saída vai para `supabase/seed.sql` (bloco de países), junto com os 7 continentes e as 5 regiões do Brasil (Norte, Nordeste, Centro-Oeste, Sudeste, Sul).
- [ ] **Step 6: Rodar** `npx supabase db reset && npx supabase test db`. Os 9 testes devem passar.
- [ ] **Step 7: Gerar os tipos** com `npx supabase gen types typescript --local > src/lib/supabase/tipos.ts`.
- [ ] **Step 8: Commit** com `feat: banco local com referências, perfis e RLS`.

---

### Task 4: Clientes Supabase, middleware e portões

**Files:**
- Create: `src/lib/supabase/client.ts`, `src/lib/supabase/server.ts`, `src/lib/supabase/admin.ts`, `src/lib/portoes.ts`, `src/middleware.ts`
- Test: `tests/unit/portoes.test.ts`

**Interfaces:**
- Consumes: `profiles` e `perfil_completo` (Task 3) e `tipos.ts`.
- Produces:
  - `criarClienteNavegador()`, `criarClienteServidor(): Promise<SupabaseClient<Database>>` (cookies do Next) e `criarClienteAdmin()` (service role, só no servidor, com `import "server-only"`)
  - `type EstadoUsuario = { logado: false } | { logado: true; perfilCompleto: boolean; precisaTrocarSenha: boolean; papel: "usuario" | "moderador" | "admin" }`
  - `destinoPortao(estado: EstadoUsuario, caminho: string): string | null`, que devolve para onde redirecionar, ou `null` para deixar passar.
  - `ROTAS_PUBLICAS = ["/", "/entrar", "/cadastro", "/auth", "/termos", "/privacidade"]` (prefixos). `/admin` exige `papel` moderador ou admin.
  - Ordem dos portões: 1) não logado em rota não pública → `/entrar?volta=<caminho>`; 2) `precisaTrocarSenha` e caminho ≠ `/trocar-senha` → `/trocar-senha`; 3) perfil incompleto e caminho ≠ `/completar-perfil` → `/completar-perfil`; 4) `/admin*` sem papel → `/`. Os portões 2 e 3 valem **também** em rotas públicas, exceto `/termos`, `/privacidade` e `/auth`.

- [ ] **Step 1: Escrever os testes unitários**

```ts
// tests/unit/portoes.test.ts
import { expect, test } from "vitest";
import { destinoPortao } from "@/lib/portoes";
const ok = { logado: true, perfilCompleto: true, precisaTrocarSenha: false, papel: "usuario" } as const;
test("visitante em rota pública passa", () => expect(destinoPortao({ logado: false }, "/")).toBeNull());
test("visitante em /perfil vai para entrar", () =>
  expect(destinoPortao({ logado: false }, "/perfil")).toBe("/entrar?volta=%2Fperfil"));
test("troca de senha tem prioridade sobre perfil", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false, precisaTrocarSenha: true }, "/perfil")).toBe("/trocar-senha"));
test("perfil incompleto é levado a completar, inclusive na home", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/")).toBe("/completar-perfil"));
test("perfil incompleto pode ler termos", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/termos")).toBeNull());
test("usuário comum fora do admin", () => expect(destinoPortao(ok, "/admin")).toBe("/"));
test("moderador entra no admin", () => expect(destinoPortao({ ...ok, papel: "moderador" }, "/admin/fila")).toBeNull());
test("sem loop na própria página do portão", () =>
  expect(destinoPortao({ ...ok, precisaTrocarSenha: true }, "/trocar-senha")).toBeNull());
```

- [ ] **Step 2: Rodar** `npm test -- portoes`. Deve falhar.
- [ ] **Step 3: Implementar** os três clientes (padrão do `@supabase/ssr` para o App Router) e `destinoPortao`.
- [ ] **Step 4: Rodar** `npm test -- portoes`. Deve passar.
- [ ] **Step 5: Implementar o `middleware.ts`.** Ele renova a sessão (`supabase.auth.getUser()`), lê `papel, precisa_trocar_senha` e `perfil_completo` do perfil do usuário, monta o `EstadoUsuario` e redireciona conforme `destinoPortao`. O `matcher` exclui `_next/static`, `_next/image`, `favicon.ico` e arquivos estáticos. Toda server action que altera dados chama `exigirEstado()` (helper em `src/lib/portoes.ts`, que usa o mesmo `destinoPortao` e lança `redirect`). Assim o portão também vale fora da navegação.
- [ ] **Step 6: Rodar** `npm run typecheck && npm test`. Deve passar.
- [ ] **Step 7: Commit** com `feat: clientes Supabase, middleware e portões de acesso`.

---

### Task 5: Entrar, cadastrar, termos e privacidade

**Files:**
- Create: `src/app/entrar/page.tsx`, `src/app/entrar/actions.ts`, `src/app/cadastro/page.tsx`, `src/app/cadastro/actions.ts`, `src/app/auth/callback/route.ts`, `src/app/termos/page.tsx`, `src/app/privacidade/page.tsx`
- Modify: `supabase/config.toml`
- Test: `tests/e2e/cadastro.spec.ts`, `tests/e2e/apoio/mailpit.ts`

**Interfaces:**
- Consumes: `criarClienteServidor` (Task 4) e `senhaSchema` (definido aqui em `src/lib/perfil/validacao.ts`, ampliado na Task 6).
- Produces:
  - `senhaSchema = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.")`
  - `entrarComEmail(form: FormData)`, `entrarComProvedor(provedor: "google" | "facebook")` e `cadastrarComEmail(form: FormData)` (server actions). O cadastro envia `options.data.aceite_termos_em = new Date().toISOString()` e `emailRedirectTo = <origin>/auth/callback`.
  - `/auth/callback?code=…&volta=…` troca o code pela sessão e redireciona para `volta` ou `/`. O middleware cuida dos portões.
  - Helper e2e: `linkDeConfirmacao(email: string): Promise<string>`, que lê a API do Mailpit local (`http://127.0.0.1:54324/api/v1/messages`).

- [ ] **Step 1: Configurar o `config.toml`:** `[auth] site_url = "http://localhost:3000"`, `additional_redirect_urls = ["http://localhost:3000/auth/callback"]`; `[auth.email] enable_confirmations = true`; `[auth.external.google]` e `[auth.external.facebook]` com `enabled = true`, `client_id = "env(SUPABASE_AUTH_GOOGLE_CLIENT_ID)"`, `secret = "env(...)"`, `redirect_uri = "http://127.0.0.1:54321/auth/v1/callback"`. Sem credenciais, os botões sociais aparecem, mas o login social só funciona depois que as credenciais forem colocadas no `.env` (passo a passo no README).
- [ ] **Step 2: Escrever o teste e2e**

```ts
// tests/e2e/cadastro.spec.ts
import { test, expect } from "@playwright/test";
import { linkDeConfirmacao } from "./apoio/mailpit";
test("cadastro por e-mail confirma e leva a completar perfil", async ({ page }) => {
  const email = `teste+${Date.now()}@teste.local`;
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByLabel(/Li e aceito os Termos de Uso e a Política de Privacidade/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Enviamos um link de confirmação para o seu e-mail.")).toBeVisible();
  await page.goto(await linkDeConfirmacao(email));
  await expect(page).toHaveURL(/\/completar-perfil/);
});
test("cadastro sem aceitar termos não envia", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill("x@teste.local");
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Você precisa aceitar os Termos e a Política de Privacidade.")).toBeVisible();
});
test("entrar mostra os três caminhos", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("button", { name: "Continuar com Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar com Facebook" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});
```

- [ ] **Step 3: Rodar** `npm run test:e2e -- cadastro`. Deve falhar.
- [ ] **Step 4: Implementar** as páginas e actions. O visual segue o esboço (cartão `.linho`, `btn-primario`). Mensagens de erro do Supabase traduzidas: credencial inválida → "E-mail ou senha incorretos."; e-mail não confirmado → "Confirme seu e-mail antes de entrar."; usuário já existe → "Já existe uma conta com este e-mail. Tente entrar.". `/entrar` tem os links "Esqueci minha senha" (a recuperação usa `resetPasswordForEmail` e leva a `/trocar-senha`) e "Criar conta".
- [ ] **Step 5: Escrever Termos e Privacidade** em texto simples e claro em português, cobrindo: quais dados são coletados (nome, sobrenome, nascimento, país/estado/cidade, e-mail e fotos enviadas), para quê, a idade mínima de 13 anos, a moderação do conteúdo, como excluir a conta (disponível na Fase 5; até lá, por pedido ao e-mail do admin) e o contato do controlador. Marcar no topo "Versão de 7 de dezembro de 2026". **Antes de publicar, o usuário deve revisar o texto, de preferência com um advogado.** Registrar isso no README.
- [ ] **Step 6: Rodar** `npm run test:e2e -- cadastro`. Os 3 testes devem passar.
- [ ] **Step 7: Commit** com `feat: login por e-mail, Google e Facebook, cadastro, termos e privacidade`.

---

### Task 6: Completar perfil (local encadeado + idade mínima)

**Files:**
- Create: `src/app/completar-perfil/page.tsx`, `src/app/completar-perfil/actions.ts`, `src/components/perfil/SeletorLocal.tsx`
- Modify: `src/lib/perfil/validacao.ts`
- Test: `tests/unit/validacao.test.ts`, `tests/e2e/completar-perfil.spec.ts`, `tests/e2e/apoio/usuarios.ts`

**Interfaces:**
- Consumes: `profiles`, `tem_idade_minima` e o erro `'idade_minima'` (Task 3); `exigirEstado` (Task 4).
- Produces:
  - `temIdadeMinima(nasc: string /* YYYY-MM-DD */, hoje: string /* YYYY-MM-DD */): boolean`. Compara strings de data, sem `Date` com fuso.
  - `hojeLocal(): string`, que devolve a data local no formato `YYYY-MM-DD`.
  - `perfilSchema = z.object({ nome, sobrenome (1–60 caracteres, sem espaços nas pontas), dataNascimento (YYYY-MM-DD, refine temIdadeMinima → "É preciso ter pelo menos 13 anos para criar uma conta."), paisCodigo (2 letras), estado (min 1), cidade (min 1) })`
  - `salvarPerfil(form: FormData): Promise<{ erro?: string }>`. Em caso de sucesso, redireciona para `/`. Para usuário de login social, também grava `aceite_termos_em` quando a caixa de aceite estiver marcada (o formulário mostra a caixa se `aceite_termos_em` for nulo).
  - `<SeletorLocal />`: país (de `paises`, ordenado por nome) → estado (`State.getStatesOfCountry`) → cidade (`City.getCitiesOfState`), com busca. Se o país não tiver estados ou cidades no pacote, vira um campo de texto livre.
  - Helper e2e: `criarUsuarioConfirmado(opcoes?: { perfilCompleto?: boolean; precisaTrocarSenha?: boolean; papel?: string }): Promise<{ email: string; senha: string }>` via service role (`auth.admin.createUser` com `email_confirm: true`).

- [ ] **Step 1: Escrever os testes unitários**

```ts
// tests/unit/validacao.test.ts
import { expect, test } from "vitest";
import { temIdadeMinima, perfilSchema } from "@/lib/perfil/validacao";
test("13 anos exatamente hoje é aceito", () => expect(temIdadeMinima("2013-12-07", "2026-12-07")).toBe(true));
test("faltando um dia é bloqueado", () => expect(temIdadeMinima("2013-12-08", "2026-12-07")).toBe(false));
test("nascido em 29/02 completa 13 em 01/03 de ano não bissexto", () => {
  expect(temIdadeMinima("2012-02-29", "2025-02-28")).toBe(false);
  expect(temIdadeMinima("2012-02-29", "2025-03-01")).toBe(true);
});
test("schema exige todos os campos", () => {
  const r = perfilSchema.safeParse({ nome: "Ana", sobrenome: "", dataNascimento: "2000-01-01", paisCodigo: "BR", estado: "MG", cidade: "" });
  expect(r.success).toBe(false);
});
```

- [ ] **Step 2: Rodar** `npm test -- validacao`. Deve falhar.
- [ ] **Step 3: Implementar** `temIdadeMinima`, `hojeLocal` e `perfilSchema`. Para a regra do 29/02, somar 13 ao ano do nascimento e, se a data resultante não existir, usar 01/03.
- [ ] **Step 4: Rodar** `npm test -- validacao`. Deve passar.
- [ ] **Step 5: Escrever o teste e2e**

```ts
// tests/e2e/completar-perfil.spec.ts
import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado } from "./apoio/usuarios";
async function entrar(page, email, senha) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar" }).click();
}
test("perfil incompleto não acessa /perfil direto (Review Focus 1)", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/completar-perfil/);
});
test("menor de 13 é bloqueado com mensagem", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("Nome", { exact: true }).fill("Bia");
  await page.getByLabel("Sobrenome").fill("Teste");
  await page.getByLabel("Data de nascimento").fill("2020-01-01");
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page.getByText("É preciso ter pelo menos 13 anos para criar uma conta.")).toBeVisible();
});
test("perfil completo leva à página inicial", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("Nome", { exact: true }).fill("Bia");
  await page.getByLabel("Sobrenome").fill("Teste");
  await page.getByLabel("Data de nascimento").fill("1990-05-10");
  await page.getByLabel("País").selectOption({ label: "Brasil" });
  await page.getByLabel("Estado").selectOption({ label: "Minas Gerais" });
  await page.getByLabel("Cidade").selectOption({ label: "Belo Horizonte" });
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
});
```

- [ ] **Step 6: Implementar** a página, a action (traduzindo a exceção `'idade_minima'` do banco para a mesma mensagem do schema) e o `SeletorLocal`.
- [ ] **Step 7: Rodar** `npm run test:e2e -- completar-perfil`. Os 3 testes devem passar.
- [ ] **Step 8: Commit** com `feat: completar perfil com local encadeado e idade mínima`.

---

### Task 7: Admin inicial, troca obrigatória de senha e página de perfil

**Files:**
- Create: `scripts/criar-admin.ts`, `src/app/trocar-senha/page.tsx`, `src/app/trocar-senha/actions.ts`, `src/app/perfil/page.tsx`, `src/app/perfil/actions.ts`
- Modify: `package.json` (script `admin:criar`), `src/components/tema/ProvedorTema.tsx` (uso da prop `aoMudar`), `src/app/layout.tsx` (tema inicial vindo do perfil)
- Test: `tests/e2e/admin-senha.spec.ts`, `tests/e2e/perfil.spec.ts`

**Interfaces:**
- Consumes: `criarClienteAdmin` (Task 4), `marcar_senha_trocada` (Task 3), `senhaSchema` (Task 5) e `useTema`/`aoMudar` (Task 2).
- Produces:
  - `npm run admin:criar`, que roda `tsx scripts/criar-admin.ts`. O script lê `ADMIN_SENHA_INICIAL` (aborta com mensagem clara se estiver vazio) e cria ou atualiza o usuário `emerson_souza.goncalves@outlook.com` com `email_confirm: true`. No perfil, grava `papel = 'admin'`, `precisa_trocar_senha = true` e dados mínimos: nome "Emerson", sobrenome "de Souza Gonçalves", `pais_codigo` "BR" e `aceite_termos_em = now()`. Data de nascimento, estado e cidade ficam vazios, e o portão de perfil pede esses dados **depois** da troca de senha. O script é idempotente.
  - `trocarSenha(form: FormData): Promise<{ erro?: string }>` com os campos `senhaAtual`, `novaSenha` e `confirmacao`. Ela valida `senhaSchema`, exige nova ≠ atual ("A nova senha precisa ser diferente da atual.") e confirmação igual ("As senhas não coincidem."), reautentica com `signInWithPassword` usando a senha atual ("Senha atual incorreta.") e chama `auth.updateUser({ password })` e depois `rpc('marcar_senha_trocada')`. Em seguida, redireciona para `/`. O mesmo formulário aparece em `/trocar-senha` (obrigatório, título "Crie uma nova senha") e em `/perfil` (opcional).
  - `salvarPreferenciasTema({ tema, aparencia })` (server action), chamada pelo `aoMudar` do `ProvedorTema` quando o usuário está logado. No login, `layout.tsx` lê `profiles.tema/aparencia` e grava nos cookies `lr-tema`/`lr-aparencia`. Com isso, o script anti-piscada já começa com a escolha do perfil em qualquer aparelho.
  - `/perfil` mostra os dados do perfil (editáveis, reusando `perfilSchema` e o `SeletorLocal`), a seção "Senha" e a seção "Aparência" (o mesmo seletor de tema).

- [ ] **Step 1: Escrever o teste e2e**

```ts
// tests/e2e/admin-senha.spec.ts
import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado } from "./apoio/usuarios";
test("primeiro acesso obriga troca e rejeita reuso (Review Focus 5)", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ precisaTrocarSenha: true, perfilCompleto: true, papel: "admin" });
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page).toHaveURL(/\/trocar-senha/);
  await page.goto("/perfil");                                   // tentativa de pular
  await expect(page).toHaveURL(/\/trocar-senha/);
  await page.reload();                                          // recarregar mantém o portão
  await expect(page).toHaveURL(/\/trocar-senha/);
  await page.getByLabel("Senha atual").fill(u.senha);
  await page.getByLabel("Nova senha", { exact: true }).fill(u.senha);
  await page.getByLabel("Confirme a nova senha").fill(u.senha);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText("A nova senha precisa ser diferente da atual.")).toBeVisible();
  await page.getByLabel("Nova senha", { exact: true }).fill("outra-senha-forte-1");
  await page.getByLabel("Confirme a nova senha").fill("outra-senha-forte-1");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/perfil");                                   // sessão segue válida
  await expect(page).toHaveURL(/\/perfil/);
});
```
```ts
// tests/e2e/perfil.spec.ts
import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado } from "./apoio/usuarios";
test("tema escolhido no perfil acompanha o usuário em outro navegador", async ({ browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  for (const [i, esperado] of [[0, "especiarias"], [1, "especiarias"]] as const) {
    const ctx = await browser.newContext(); const page = await ctx.newPage();
    await page.goto("/entrar");
    await page.getByLabel("E-mail").fill(u.email);
    await page.getByLabel("Senha").fill(u.senha);
    await page.getByRole("button", { name: "Entrar" }).click();
    if (i === 0) {
      await page.getByRole("button", { name: "Escolher tema" }).click();
      await page.getByRole("button", { name: /Açafrão & Páprica/ }).click();
    }
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-tema", esperado);
    await ctx.close();
  }
});
```

- [ ] **Step 2: Rodar** `npm run test:e2e -- admin-senha perfil`. Deve falhar.
- [ ] **Step 3: Implementar** o script, as páginas, as actions e a sincronização de tema conforme a seção Interfaces.
- [ ] **Step 4: Rodar** `npm run test:e2e -- admin-senha perfil`. Deve passar.
- [ ] **Step 5: Rodar de verdade:** colocar a senha provisória em `ADMIN_SENHA_INICIAL` no `.env.local`, rodar `npm run admin:criar` e entrar com o e-mail do admin em `http://localhost:3000/entrar`. Deve redirecionar para "Crie uma nova senha".
- [ ] **Step 6: Commit** com `feat: admin inicial, troca obrigatória de senha e página de perfil`.

---

### Task 8: Verificação final da Fase 1

**Files:** nenhum novo, só correções que aparecerem.

- [ ] **Step 1: Rodar tudo:** `npm run lint && npm run typecheck && npm test && npx supabase test db && npm run test:e2e`. Tudo deve passar.
- [ ] **Step 2: Contraste:** rodar o Playwright com `@axe-core/playwright` (dev dep) em `/`, `/entrar` e `/cadastro` nos 6 temas, com a regra `color-contrast`. Zero violações. Ajustar os tokens se precisar e registrar a mudança no design (seção 8.7).
- [ ] **Step 3: Movimento reduzido:** e2e com `reducedMotion: "reduce"` verificando que `getAnimations().length === 0` no hero.
- [ ] **Step 4: Celular:** e2e com o viewport `iPhone 13` em `/`, `/entrar` e `/completar-perfil`, sem rolagem horizontal (`scrollWidth <= clientWidth`).
- [ ] **Step 5: Commit** com `test: verificação final da Fase 1 (contraste, movimento, celular)`.

---

## Notas para as próximas fases (decididas no design, para não esquecer)

- **Fase 2:** a busca por ingredientes é uma função SQL `buscar_por_ingredientes(ids int[], max_faltando int, tipo text, ...)`. Ela expande os "pais" marcados para incluir os "filhos" (CTE recursiva em `pai_id`), ignora `basico` e `opcional` e ordena por porcentagem. A busca por nome usa `pg_trgm` + `unaccent`.
- **Fase 3:** a aprovação em lote só atua em `campos_incertos = '{}'`, com confirmação mostrando a quantidade. Edição de receita aprovada usa `revisao_de`.
- **Fase 4:** modelo Claude com visão, chamado do servidor e com saída estruturada (tool use). O preparo e as dicas são reescritos, e os ingredientes saem fiéis. Os scans ficam no bucket privado `scans`. O limite diário da câmera é configurável por variável de ambiente.
- **Fase 5:** exclusão de conta que apaga os dados pessoais e mantém as receitas aprovadas como "autor removido". URL de exclusão de dados da Meta.
