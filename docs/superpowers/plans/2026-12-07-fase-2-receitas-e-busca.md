# Fase 2 — Receitas e busca: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (escolhido "Nativo"). Os passos usam checkbox (`- [ ]`).

**Objetivo:** criar o acervo (pratos-mãe, receitas, ingredientes canônicos com sinônimos e famílias), a busca por ingredientes ordenada por porcentagem com filtros e as páginas de receita, de prato pelo mundo (com mapa) e a página inicial completa.

**Arquitetura:** o banco faz o trabalho pesado. Uma função SQL `buscar_receitas` aplica as regras de ingredientes (família, básicos, opcionais, faltando até N) e os filtros, e devolve as receitas já ordenadas. As páginas são Server Components que leem pelo cliente Supabase do servidor (RLS: o público só vê `aprovada`). O estado da busca fica na URL (`/explorar?ing=1,2&faltando=2&tipo=salgado…`), então os resultados podem ser compartilhados e o botão Voltar funciona.

**Tecnologias:** Next.js 16.5 (App Router), Supabase Postgres (`pg_trgm`, `unaccent`), pgTAP, Vitest, Playwright, country-state-city (latitude/longitude dos países para o mapa).

**Spec:** `docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md` (8.1, 8.2, 8.6, 8.7). Plano da Fase 1: `docs/superpowers/plans/2026-12-07-livro-de-receitas.md`.

## Global Constraints

Todas as da Fase 1 continuam valendo (pt-BR, rodapé em todas as rotas, só tokens de cor, 6 temas com contraste AA, `prefers-reduced-motion` sem animação, chaves secretas só no servidor). E mais:

- O público só vê receitas e pratos com `status = 'aprovada'`. O autor vê os próprios pendentes. Moderador e admin veem tudo (RLS).
- Ingredientes básicos (sal, água, óleo, pimenta-do-reino…) não contam como faltando, a menos que o usuário desligue isso. Ingredientes `opcional` nunca contam como faltando.
- Família: marcar o pai satisfaz os filhos; marcar o filho **não** satisfaz o pai.
- A busca por nome tolera erro de digitação e acento (`pg_trgm` + `unaccent`).
- As receitas de exemplo são escritas do zero para este projeto (sem copiar texto de livros nem de sites).
- Sem imagens reais nesta fase: a receita sem `imagem` mostra o emoji da categoria sobre o fundo `.foto` do tema. A ilustração padrão por categoria é da Fase 5.

## Review Focus

1. **Sinônimo no seletor:** digitar "aipim" ou "macaxeira" encontra o canônico "mandioca", sem duplicar a opção. → teste pgTAP na Task 2 e e2e na Task 4.
2. **Nenhum ingrediente marcado:** `/explorar` sem `ing` lista receitas pelos filtros (ordem alfabética), sem erro e sem 0%. → pgTAP na Task 2 e e2e na Task 4.
3. **Parâmetros de URL inválidos ou maliciosos** (`ing=abc`, `faltando=-5`, `tipo=xyz`, slug inexistente): a página não quebra. Valores inválidos são ignorados, e um slug inexistente dá 404. → unitário na Task 4 e e2e nas Tasks 3 e 4.
4. **Receita pendente pelo link direto:** quem não é autor nem moderador recebe 404 em `/receitas/<slug-pendente>`. → e2e na Task 3.
5. **Prato com uma única variação ou com país sem coordenadas:** a página do prato e o mapa funcionam (o mapa ignora o país sem coordenada). → unitário na Task 5.

---

## Estrutura de arquivos (Fase 2)

```
supabase/
  migrations/20261207000004_acervo.sql        # enums, tabelas, índices, RLS, slugs
  migrations/20261207000005_busca.sql         # sugerir_ingredientes, buscar_receitas
  seed.sql                                    # + chama os blocos de acervo (sql_paths)
  seeds/ingredientes.sql                      # canônicos, sinônimos, famílias, básicos
  seeds/receitas.sql                          # pratos e receitas de exemplo (aprovadas)
  tests/acervo.test.sql                       # RLS do acervo
  tests/busca.test.sql                        # regras da busca
src/
  lib/receitas/tipos.ts                       # tipos de domínio + rótulos
  lib/receitas/filtros.ts                     # lerFiltros(searchParams) → Filtros; paraQuery()
  lib/receitas/mapa.ts                        # projetar(lat, lng) e pinosDoPrato()
  lib/receitas/consultas.ts                   # leitura (server-only): buscar, receitaPorSlug, pratoPorSlug, destaques
  app/explorar/page.tsx                       # resultados + filtros
  app/receitas/[slug]/page.tsx                # página da receita
  app/pratos/page.tsx                         # índice dos pratos
  app/pratos/[slug]/page.tsx                  # prato pelo mundo (mapa + lista por continente)
  app/api/ingredientes/route.ts               # GET ?q= → sugestões (autocompletar)
  app/page.tsx                                # início completo
  components/receitas/SeletorIngredientes.tsx # autocompletar + chips (cliente)
  components/receitas/CartaoReceita.tsx
  components/receitas/PainelFiltros.tsx
  components/receitas/MapaPrato.tsx
  styles/receitas.css                         # cartões, grade, ficha, passos, mapa, filtros (portados do esboço)
tests/
  unit/filtros.test.ts  unit/mapa.test.ts
  e2e/receita.spec.ts  e2e/explorar.spec.ts  e2e/pratos.spec.ts  e2e/inicio.spec.ts (ampliado)
```

---

### Task 1: Tabelas do acervo com RLS e dados de exemplo

**Files:** Create `supabase/migrations/20261207000004_acervo.sql`, `supabase/seeds/ingredientes.sql`, `supabase/seeds/receitas.sql`, `supabase/tests/acervo.test.sql`. Modify `supabase/config.jsonc` (`sql_paths: ["./seed.sql", "./seeds/ingredientes.sql", "./seeds/receitas.sql"]`), `src/lib/supabase/tipos.ts` (regerar).

**Interfaces — Produces (SQL):**
- `create extension if not exists pg_trgm; create extension if not exists unaccent;` e uma função `imutavel_unaccent(text) returns text` (immutable, para índices).
- Enums: `status_conteudo ('pendente','aprovada','rejeitada')`, `tipo_receita ('doce','salgado')`, `origem_receita ('livro','camera','usuario')`, `dificuldade_receita ('facil','media','dificil')`, `categoria_receita ('entrada','prato_principal','acompanhamento','sobremesa','bebida','pao','molho','lanche','sopa')`, `categoria_ingrediente ('hortifruti','carnes','peixes','laticinios','graos','temperos','padaria','bebidas','outros')`.
- `ingredientes(id serial pk, nome text not null unique, sinonimos text[] not null default '{}', pai_id int fk ingredientes on delete set null, basico boolean not null default false, categoria categoria_ingrediente not null default 'outros')`, com índice trigram em `imutavel_unaccent(nome)`.
- `pratos(id serial pk, nome text not null, slug text not null unique, descricao text, imagem_capa text, status status_conteudo not null default 'pendente', criado_em timestamptz default now())`.
- `receitas(id serial pk, prato_id int fk pratos on delete set null, titulo text not null, slug text not null unique, nome_original text, descricao text, pais_id int fk paises, regiao_id int fk regioes, tipo tipo_receita not null, categoria categoria_receita not null, porcoes int check (porcoes > 0), tempo_preparo_min int check (>= 0), tempo_cozimento_min int check (>= 0), dificuldade dificuldade_receita, passos text[] not null default '{}', dicas text, imagem text, status status_conteudo not null default 'pendente', origem origem_receita not null default 'usuario', fonte text, imagem_original text, campos_incertos text[] not null default '{}', autor_id uuid fk auth.users on delete set null, aprovado_por uuid fk auth.users on delete set null, revisao_de int fk receitas on delete cascade, lote_id int, criado_em timestamptz default now())`. Índices: trigram em `imutavel_unaccent(titulo)`, btree em `(status, pais_id)`, `(status, tipo)`, `(status, categoria)`, `prato_id`.
- `receita_ingredientes(id serial pk, receita_id int not null fk receitas on delete cascade, ingrediente_id int not null fk ingredientes, ordem int not null default 0, quantidade numeric, unidade text, observacao text, opcional boolean not null default false, texto_original text)`, índice em `ingrediente_id` e em `receita_id`.
- `fotos_pratos(id serial pk, receita_id int not null fk receitas on delete cascade, usuario_id uuid fk auth.users on delete set null, imagem text not null, legenda text, status status_conteudo not null default 'pendente', criado_em timestamptz default now())`. Só a tabela e a RLS; o envio é da Fase 3.
- Gatilho `receitas_slug` e `pratos_slug` (before insert): se `slug` vier nulo, gera a partir do título/nome (`unaccent`, minúsculas, não alfanumérico → `-`), acrescentando `-2`, `-3`… se já existir.
- RLS:
  - `ingredientes`: leitura pública. Escrita só `eh_moderador()`.
  - `pratos`, `receitas`, `fotos_pratos`: `select` quando `status = 'aprovada'` ou `autor_id/usuario_id = auth.uid()` ou `eh_moderador()`. `insert` só autenticado, com `autor_id = auth.uid()` e `status = 'pendente'` (pratos: só moderador insere). `update`/`delete` só `eh_moderador()` (a edição pelo autor via `revisao_de` é da Fase 3).
  - `receita_ingredientes`: `select` quando a receita é visível (subconsulta em `receitas`, que já passa pela RLS). Escrita: o autor da receita pendente ou moderador.
- Grants: `select` para `anon, authenticated` em todas; `insert` para `authenticated` em receitas, receita_ingredientes e fotos_pratos.
- Seeds:
  - `seeds/ingredientes.sql`: cerca de 150 ingredientes canônicos com categoria. Básicos: sal, água, óleo, azeite, pimenta-do-reino, açúcar. Sinônimos (no mínimo mandioca ← aipim, macaxeira; abóbora ← jerimum; cheiro-verde ← salsinha e cebolinha; pimentão; coentro). Famílias (no mínimo frango ⊃ peito de frango, coxa de frango, frango inteiro; queijo ⊃ parmesão, queijo minas, muçarela; arroz ⊃ arroz arbóreo, arroz basmati; carne bovina ⊃ carne moída, acém, músculo; peixe ⊃ bacalhau, peixe branco). Usar `insert … on conflict (nome) do nothing` e atualizar `pai_id` por nome.
  - `seeds/receitas.sql`: pelo menos 6 pratos-mãe aprovados e 20 receitas aprovadas, todas com país, ingredientes e 4 a 7 passos escritos para o projeto. Obrigatório: "Arroz com frango pelo mundo" (galinhada 🇧🇷, arroz con pollo 🇵🇪, paella valenciana 🇪🇸, biryani de frango 🇮🇳, jollof com frango 🇳🇬, arroz de cabidela 🇵🇹); "Pudins e flans" (pudim de leite 🇧🇷, flan 🇲🇽, crème caramel 🇫🇷, leche flan 🇵🇭); "Ensopados de peixe" (moqueca baiana 🇧🇷, bouillabaisse 🇫🇷, caldeirada 🇵🇹). Mais receitas avulsas (por exemplo, pão de queijo, brigadeiro, escondidinho de mandioca, shakshuka, tabule) e **uma receita `pendente`** (slug `receita-pendente-exemplo`) para os testes de RLS. Os ingredientes de cada receita são ligados pelo nome canônico (subselect), com `opcional = true` em pelo menos uma.

- [ ] **Step 1: Escrever o teste pgTAP `supabase/tests/acervo.test.sql`** (deve falhar):
  - `anon` vê `count(*) from receitas where slug = 'receita-pendente-exemplo'` = 0; vê ≥ 20 receitas aprovadas.
  - Um usuário autenticado comum insere uma receita `pendente` com `autor_id = auth.uid()` (lives_ok), não insere com `status = 'aprovada'` (throws_ok) e enxerga a própria pendente (count = 1).
  - Esse usuário não consegue `update receitas set status='aprovada'` (0 linhas afetadas, verificado relendo como moderador).
  - O moderador (perfil `papel = 'moderador'`) vê a receita pendente do seed.
  - O gatilho de slug gera `galinhada-2` ao inserir outro título "Galinhada".
  - `receita_ingredientes` da receita pendente não aparece para `anon`.
- [ ] **Step 2: Rodar** `npx supabase test db`. Esperado: FAIL (a relação `receitas` não existe).
- [ ] **Step 3: Escrever a migração e os seeds** conforme as Interfaces. Atualizar `sql_paths`.
- [ ] **Step 4: Rodar** `npx supabase db reset && npx supabase test db`. Esperado: todos os testes passam (os de profiles continuam passando).
- [ ] **Step 5: Regerar os tipos** com `npx supabase gen types typescript --local > src/lib/supabase/tipos.ts` e rodar `npm run typecheck`.
- [ ] **Step 6: Commit** com `feat: acervo de pratos, receitas e ingredientes com RLS e exemplos`.

---

### Task 2: Funções de busca no banco

**Files:** Create `supabase/migrations/20261207000005_busca.sql`, `supabase/tests/busca.test.sql`. Modify `src/lib/supabase/tipos.ts` (regerar).

**Interfaces — Produces (SQL, `security invoker`, `stable`, RLS vale):**
- `sugerir_ingredientes(q text, limite int default 8) returns table(id int, nome text, casou text)`: compara `imutavel_unaccent(lower(q))` com o nome e cada sinônimo (prefixo primeiro, depois similaridade trigram > 0.3), uma linha por canônico (`casou` = o termo que casou, para mostrar "aipim → mandioca"), ordenado por prefixo e depois similaridade.
- `buscar_receitas(ing int[] default '{}', max_faltando int default null, contar_basicos boolean default false, termo text default null, tipo_f tipo_receita default null, categoria_f categoria_receita default null, continente_f smallint default null, pais_f char(2) default null, tempo_max int default null, dificuldade_f dificuldade_receita default null, limite int default 24, deslocamento int default 0) returns table(id int, slug text, titulo text, tipo tipo_receita, categoria categoria_receita, pais_codigo char(2), pais_nome text, tempo_total int, dificuldade dificuldade_receita, imagem text, prato_nome text, total int, tenho int, faltando text[], porcentagem int, total_resultados bigint)`.
  - Expande `ing` com os descendentes (CTE recursiva em `pai_id`).
  - Por receita, conta os ingredientes "que contam": exclui `opcional` e, se `contar_basicos = false`, os `basico`. Um ingrediente conta como "tenho" se o id está no conjunto expandido.
  - `faltando` = nomes dos que contam e não tenho, na `ordem` da receita.
  - `porcentagem` = `round(100 * tenho / nullif(total, 0))`; uma receita sem ingredientes que contam vale 100.
  - Com `ing` vazio, não filtra por faltando e ordena por `titulo`. Com `ing` preenchido, exige `tenho >= 1`, aplica `cardinality(faltando) <= max_faltando` quando `max_faltando` não é nulo e ordena por `porcentagem desc, cardinality(faltando) asc, titulo`.
  - `termo`: `imutavel_unaccent(titulo) % imutavel_unaccent(termo)` ou `ilike` sem acento contendo o termo (também em `nome_original` e no nome do prato).
  - Só `status = 'aprovada'` e `revisao_de is null`. `total_resultados` = `count(*) over ()` antes da paginação.
- `grant execute` para `anon, authenticated`.

- [ ] **Step 1: Escrever `supabase/tests/busca.test.sql`** (deve falhar), com dados criados dentro do teste (ingredientes `t-frango` ⊃ `t-peito`, `t-arroz`, `t-sal` básico, `t-salsa` opcional; receitas aprovadas R1 = peito + arroz + sal + salsa opcional, R2 = t-frango + arroz, R3 = arroz + feijão-teste) e asserções:
  - `sugerir_ingredientes('aipim')` devolve uma linha com `nome = 'mandioca'` (Review Focus 1); `sugerir_ingredientes('macaxeira')` também; `sugerir_ingredientes('mandi')` não duplica.
  - Marcar `t-frango` + `t-arroz` → R1 com 100% (sal e salsa não contam) e R2 com 100%.
  - Marcar `t-peito` + `t-arroz` → R1 100%; R2 com `faltando = {t-frango}` (o filho não satisfaz o pai).
  - `contar_basicos = true` → R1 com `faltando = {t-sal}`.
  - `max_faltando = 0` exclui R3 quando marcado só `t-arroz`; `max_faltando = 1` inclui.
  - `ing = '{}'` → retorna receitas aprovadas em ordem alfabética e nenhuma pendente (Review Focus 2).
  - `termo = 'galinhda'` (erro de digitação) encontra "Galinhada"; `termo = 'paella'` encontra "Paella valenciana".
  - `pais_f = 'BR'` só traz receitas do Brasil; `tipo_f = 'doce'` só doces.
- [ ] **Step 2: Rodar** `npx supabase test db`. Esperado: FAIL (as funções não existem).
- [ ] **Step 3: Escrever a migração** conforme as Interfaces.
- [ ] **Step 4: Rodar** `npx supabase db reset && npx supabase test db`. Esperado: PASS em tudo.
- [ ] **Step 5: Regerar os tipos** e rodar `npm run typecheck`.
- [ ] **Step 6: Commit** com `feat: busca por ingredientes e sugestões com sinônimos no banco`.

---

### Task 3: Página da receita

**Files:** Create `src/lib/receitas/tipos.ts`, `src/lib/receitas/consultas.ts`, `src/app/receitas/[slug]/page.tsx`, `src/components/receitas/CartaoReceita.tsx`, `src/styles/receitas.css` (importado em `globals.css`), `tests/e2e/receita.spec.ts`.

**Interfaces:**
- `tipos.ts`: `ROTULO_CATEGORIA: Record<Categoria, string>` ("Prato principal"…), `EMOJI_CATEGORIA: Record<Categoria, string>`, `ROTULO_DIFICULDADE`, `formatarTempo(min: number | null): string` ("1h10", "45 min", "—").
- `consultas.ts` (server-only): `receitaPorSlug(slug: string): Promise<ReceitaCompleta | null>` (receita + país + região + prato + ingredientes ordenados, lidos com o cliente do servidor, então a RLS decide) e `ResumoReceita` = o tipo de uma linha de `buscar_receitas`.
- `CartaoReceita({ r, mostrarFaltando? }: { r: ResumoReceita; mostrarFaltando?: boolean })`: link para `/receitas/{slug}`, emoji da categoria, título, "País · tempo", etiqueta tipo, barra de porcentagem e "Falta: …" quando `mostrarFaltando`.
- Página: `generateMetadata` com o título da receita. `notFound()` se `receitaPorSlug` devolver null. Layout do esboço (`.receita-topo`, `.infos`, `.ficha` com checkboxes, `.passos`), etiqueta "opcional", link do prato-mãe no topo ("Arroz com frango pelo mundo › Brasil"), fonte quando houver ("Adaptado de …"), selo "Aguardando revisão" quando `status = 'pendente'` (visível só para o autor ou moderador). "Fotos de quem fez" lista as fotos aprovadas ou mostra "Ainda não há fotos. Seja o primeiro!". O botão "Eu fiz!" fica desabilitado com o texto "Envio de fotos em breve" (Fase 3).

- [ ] **Step 1: Escrever `tests/e2e/receita.spec.ts`** (deve falhar):
  - `/receitas/galinhada` mostra o heading "Galinhada", a lista de ingredientes com "arroz", o passo 1 e um link para o prato "Arroz com frango pelo mundo".
  - Uma receita com ingrediente opcional mostra a etiqueta "opcional".
  - `/receitas/nao-existe` → status 404 (`response.status()`).
  - `/receitas/receita-pendente-exemplo` para visitante → 404 (Review Focus 4).
  - O moderador logado (criado com `criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" })`) vê a pendente com "Aguardando revisão".
- [ ] **Step 2: Rodar** `npx playwright test receita`. Esperado: FAIL (404 em tudo).
- [ ] **Step 3: Implementar** tipos, consultas, cartão, página e CSS portado do esboço (`.receita-topo`, `.receita-foto`, `.infos`, `.ficha`, `.ingredientes`, `.passos`, `.duas-col`, `.etiqueta`, `.card`, `.foto`, `.grade`, `.galeria`), usando só tokens.
- [ ] **Step 4: Rodar** `npx playwright test receita`. Esperado: PASS.
- [ ] **Step 5: Commit** com `feat: página da receita`.

---

### Task 4: Explorar — busca por ingredientes e filtros

**Files:** Create `src/lib/receitas/filtros.ts`, `src/app/api/ingredientes/route.ts`, `src/components/receitas/SeletorIngredientes.tsx`, `src/components/receitas/PainelFiltros.tsx`, `src/app/explorar/page.tsx`, `tests/unit/filtros.test.ts`, `tests/e2e/explorar.spec.ts`. Modify `src/lib/receitas/consultas.ts` (`buscar(f: Filtros)`).

**Interfaces:**
- `type Filtros = { ing: number[]; faltando: number | null; basicos: boolean; termo: string; tipo: "doce" | "salgado" | null; categoria: Categoria | null; continente: number | null; pais: string | null; tempo: number | null; dificuldade: Dificuldade | null; pagina: number }`.
- `lerFiltros(sp: Record<string, string | string[] | undefined>): Filtros`: ignora valores inválidos. `ing` aceita só inteiros positivos, sem repetição, até 20. `faltando` é um inteiro de 0 a 10 ou null (o padrão é 2 quando há ingredientes). `pais` são 2 letras maiúsculas. `pagina` ≥ 1. `termo` é aparado e cortado em 80 caracteres.
- `paraQuery(f: Partial<Filtros>): string`: o inverso, omitindo os padrões (`/explorar?ing=3,7&faltando=0`).
- `GET /api/ingredientes?q=` → `{ sugestoes: { id, nome, casou }[] }` (q aparado, de 1 a 40 caracteres, senão lista vazia); rota pública (incluir `/api/ingredientes` em `ROTAS_PUBLICAS` e `ROTAS_SEMPRE_LIVRES` com teste unitário em `portoes.test.ts`).
- `SeletorIngredientes({ iniciais, nomeCampo = "ing", aoMudar? })` (cliente): combobox acessível (`role="combobox"`, `aria-expanded`, `aria-controls`, lista `role="listbox"`, setas, Enter e Esc) com debounce de 200 ms. Cada escolha vira um chip removível (botão "Remover {nome}"). O sinônimo aparece como "aipim → mandioca". Um `input hidden name="ing"` leva os ids separados por vírgula.
- `PainelFiltros` (formulário GET para `/explorar`): seletor de ingredientes; segmentado "Faltando até 2" / "Só o que tenho" (`faltando` = 2 | 0); tipo Todos/Salgado/Doce; selects de continente, país (com receitas aprovadas), categoria e dificuldade; tempo máximo (30/60/120 min); checkbox "Contar sal, água, óleo e pimenta como faltando"; campo de nome; botão "Buscar". Funciona sem JS (submit normal); com JS, mudar um filtro envia o formulário.
- Página `/explorar`: `lerFiltros(await searchParams)` → `buscar`. Título "Receitas" com o total ("12 receitas"). Com ingredientes, mostra "ordenadas pelo que você já tem" e o cartão com porcentagem e o que falta. Estado vazio: "Nenhuma receita encontrada com esses filtros." e o link "Limpar filtros". Paginação "Mais receitas" (`pagina + 1`) quando `total_resultados > pagina × 24`.

- [ ] **Step 1: Escrever `tests/unit/filtros.test.ts`** (deve falhar): `lerFiltros({ ing: "3,abc,3,-1,7" }).ing` = `[3, 7]`; `faltando: "-5"` → null; `faltando: "99"` → null; `tipo: "xyz"` → null; `pais: "br"` → null; `pais: "BR"` → "BR"; `pagina: "0"` → 1; termo com 200 caracteres → 80; `paraQuery(lerFiltros({ ing: "3,7", faltando: "0" }))` = `"ing=3%2C7&faltando=0"` (ou a forma equivalente decodificada, comparada via `URLSearchParams`). E em `portoes.test.ts`: um visitante em `/api/ingredientes` → null.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL (o módulo não existe; o portão redireciona).
- [ ] **Step 3: Implementar** `filtros.ts` e a mudança nos portões. Rodar `npm test`. Esperado: PASS.
- [ ] **Step 4: Escrever `tests/e2e/explorar.spec.ts`** (deve falhar):
  - Digitar "aipim" no seletor mostra a opção "aipim → mandioca"; escolhê-la cria o chip "mandioca"; "Buscar" leva a uma URL com `ing=` e o "Escondidinho de mandioca" aparece na lista (Review Focus 1).
  - `/explorar?ing=<frango>,<arroz>&faltando=0` (ids lidos do banco via `clienteAdmin`) lista a "Galinhada" com "100%" antes de receitas com menos.
  - `/explorar` sem parâmetros lista receitas e não mostra "%" (Review Focus 2).
  - `/explorar?tipo=doce` só tem cartões com a etiqueta "doce".
  - `/explorar?termo=galinhda` encontra "Galinhada".
  - `/explorar?ing=abc&faltando=-5&tipo=xyz` responde 200 e lista receitas (Review Focus 3).
  - Um filtro que não acha nada mostra "Nenhuma receita encontrada com esses filtros.".
- [ ] **Step 5: Rodar** `npx playwright test explorar`. Esperado: FAIL.
- [ ] **Step 6: Implementar** a rota de sugestões, o seletor, o painel, a página e o CSS (`.layout-busca`, `.filtros`, `.seg`, `.chips`, barra de porcentagem) portados do esboço.
- [ ] **Step 7: Rodar** `npx playwright test explorar` e `npm test`. Esperado: PASS.
- [ ] **Step 8: Commit** com `feat: explorar com busca por ingredientes e filtros`.

---

### Task 5: Pratos pelo mundo (índice, página do prato e mapa)

**Files:** Create `src/lib/receitas/mapa.ts`, `src/components/receitas/MapaPrato.tsx`, `src/app/pratos/page.tsx`, `src/app/pratos/[slug]/page.tsx`, `tests/unit/mapa.test.ts`, `tests/e2e/pratos.spec.ts`. Modify `consultas.ts` (`pratoPorSlug`, `listarPratos`).

**Interfaces:**
- `projetar(lat: number, lng: number): { x: number; y: number }`: projeção equirretangular em porcentagem (`x = (lng + 180) / 3.6`, `y = (90 - lat) / 1.8`), limitada a 0–100.
- `pinosDoPrato(variacoes: { slug: string; titulo: string; paisCodigo: string | null }[], coords: (codigo: string) => { lat: number; lng: number } | null): Pino[]`, com `Pino = { slug; titulo; bandeira; x; y }`. Ignora país nulo ou sem coordenada (Review Focus 5). Um país com várias receitas gera pinos deslocados (+1,2 % em y por repetição) para não sobrepor. `bandeira` é o emoji regional a partir do código.
- `MapaPrato({ pinos, pontosFundo })` (server): SVG `viewBox="0 0 100 50"` com a grade (graticule) e um ponto discreto por país do catálogo (`pontosFundo`, projetado de `Country.getAllCountries()` do country-state-city, o que desenha o contorno do mundo), mais os pinos (`.pino`, links para a receita, `aria-label` "{titulo} — {país}"). `role="img"` com `aria-label` "Mapa das variações". Animação de entrada dos pinos só sem reduced-motion.
- `pratoPorSlug(slug)`: prato aprovado + receitas aprovadas com país e continente. `listarPratos()`: pratos aprovados com a contagem de variações e até 5 nomes de países.
- `/pratos`: grade de cartões "N variações", título, países (como no esboço). `/pratos/[slug]`: `.mae-topo` (etiqueta "Prato pelo mundo · N variações", título, descrição), mapa e lista agrupada por continente (`.continente`, `.variacoes`, `.card.var`), com o emoji do continente. Slug inexistente → 404.

- [ ] **Step 1: Escrever `tests/unit/mapa.test.ts`** (deve falhar): `projetar(0, 0)` = `{ x: 50, y: 50 }`; `projetar(90, 180)` = `{ x: 100, y: 0 }`; `pinosDoPrato` com uma variação sem país e outra com país sem coordenada → só os válidos; duas receitas do mesmo país → `y` diferentes; uma única variação → 1 pino; bandeira de "BR" = "🇧🇷".
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `mapa.ts`. Rodar `npm test`. Esperado: PASS.
- [ ] **Step 4: Escrever `tests/e2e/pratos.spec.ts`** (deve falhar): `/pratos` lista "Arroz com frango pelo mundo" com "6 variações"; a página do prato tem os headings de continente "América do Sul", "Europa", "Ásia" e "África" e um link para a "Paella valenciana"; o mapa (`role=img`, nome "Mapa das variações") contém um link de pino para a galinhada; `/pratos/nao-existe` → 404.
- [ ] **Step 5: Implementar** consultas, componente, páginas e CSS (`.mae-topo`, `.mapa`, `.pino`, `.continente`, `.variacoes`, `.card.var`, `.mini`).
- [ ] **Step 6: Rodar** `npx playwright test pratos`. Esperado: PASS.
- [ ] **Step 7: Commit** com `feat: pratos pelo mundo com mapa e variações por continente`.

---

### Task 6: Página inicial completa

**Files:** Modify `src/app/page.tsx`, `tests/e2e/inicio.spec.ts`, `src/lib/receitas/consultas.ts` (`destaques()`, `numerosDoAcervo()`).

**Interfaces:**
- `numerosDoAcervo(): Promise<{ receitas: number; paises: number; pratos: number; fotos: number }>` (só aprovados).
- `destaques(): Promise<{ pratos: ResumoPrato[]; recentes: ResumoReceita[] }>`: 4 pratos com mais variações e 8 receitas aprovadas mais recentes.
- Hero: o campo vira o `SeletorIngredientes` dentro de um formulário GET para `/explorar` com o botão "Ver receitas →" (some o "chega em breve"). Abaixo: a faixa de números (`.faixa`, com `toLocaleString("pt-BR")`), "Um prato, muitas histórias" (cartões de pratos com "ver todos →" para `/pratos`), "Receitas recentes" (grade de `CartaoReceita`) e "Fotos de quem fez" (fotos aprovadas ou o estado vazio "As fotos de quem cozinhou aparecem aqui.").
- Elementos `.revela` aparecem ao rolar (IntersectionObserver num pequeno componente cliente; sem JS ou com reduced-motion, tudo visível).

- [ ] **Step 1: Ampliar `tests/e2e/inicio.spec.ts`** (deve falhar): o seletor do hero está habilitado; escolher "frango" e clicar em "Ver receitas →" leva a `/explorar?ing=`; a seção "Um prato, muitas histórias" tem o link "Arroz com frango pelo mundo"; a faixa mostra "receitas" com um número ≥ 20.
- [ ] **Step 2: Rodar** `npx playwright test inicio`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npx playwright test inicio`. Esperado: PASS.
- [ ] **Step 5: Commit** com `feat: página inicial completa com busca, pratos e recentes`.

---

### Task 7: Verificação final da Fase 2

- [ ] **Step 1: Ampliar `tests/e2e/qualidade.spec.ts`:** incluir `/explorar?ing=<frango>`, `/receitas/galinhada` e `/pratos/arroz-com-frango-pelo-mundo` no teste de contraste (6 temas) e no de celular (sem rolagem horizontal). O teste de movimento reduzido passa a valer também para `.pino` e `.revela`.
- [ ] **Step 2: Rodar** `npm run lint && npm run typecheck && npm test && npx supabase test db && npm run test:e2e`. Esperado: tudo passa. Corrigir os tokens ou o CSS se o contraste falhar e registrar na seção 8.7 do design.
- [ ] **Step 3: Desempenho da busca:** gerar 5.000 receitas sintéticas numa transação de teste (pgTAP ou script `scripts/carga-busca.sql` com `rollback`) e medir `explain analyze` de `buscar_receitas` com 3 ingredientes. Esperado: < 300 ms no banco local. Se passar disso, adicionar índices e registrar a decisão no ledger.
- [ ] **Step 4: Commit** com `test: verificação final da Fase 2 (contraste, celular, desempenho)`.
