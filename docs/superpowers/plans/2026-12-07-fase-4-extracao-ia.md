# Fase 4 — Extração inteligente (IA de visão): plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (escolhido "Nativo"). Os passos usam checkbox (`- [ ]`).

**Objetivo:** ler páginas de livros de receitas (pasta `receitas-escaneadas/` e câmera do celular) com IA de visão — **Claude (padrão) ou um modelo local** (LM Studio, Ollama ou qualquer servidor compatível com a API da OpenAI) — e transformá-las em receitas `pendente`, com campos incertos marcados, modo de preparo reescrito, ingredientes fiéis ligados ao cadastro canônico (ou sugeridos para a moderação), recorte da foto do prato, receitas em duas páginas, importação em lote retomável com relatório de custo e limite diário na câmera.

**Arquitetura:** um núcleo de extração (`src/lib/ia/`) monta prompt e páginas, chama um **provedor** e devolve um resultado validado (zod) e normalizado. Há dois provedores atrás da mesma interface `ProvedorIA`: `anthropic` (`@anthropic-ai/sdk`, `beta.messages.parse` + `betaZodOutputFormat`) e `local` (`fetch` em `<IA_LOCAL_URL>/chat/completions`, o formato OpenAI que LM Studio, Ollama, llama.cpp, vLLM, Jan e LocalAI expõem, com `response_format` JSON Schema). O provedor é escolhido por `IA_PROVEDOR` e injetado, então os testes usam provedores falsos e nada chama IA real. O importador (`scripts/importar.ts`) é uma casca fina sobre um núcleo puro (`src/lib/importacao/nucleo.ts`) que recebe extrator e repositório injetados. O repositório Supabase grava cada arquivo numa única chamada `gravar_importacao` (transação), por isso uma interrupção nunca deixa receitas pela metade. A câmera usa o mesmo núcleo por uma Server Action, com limite diário por usuário. O modo `IA_SIMULADA=1` (bloqueado em produção) devolve uma extração fixa, para e2e e demonstração.

**Tecnologias:** Next.js 16.5 (Server Actions), Supabase Postgres + Storage, `@anthropic-ai/sdk`, `sharp` (redimensionar, recortar), `pdfjs-dist` + `@napi-rs/canvas` (rasterizar páginas de PDF), `heic-convert` (HEIC→JPEG), zod 4, pgTAP, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md` (8.1 lotes/importacoes, 8.3 inteira, 8.5 "acompanhamento das importações", 8.8). Planos anteriores: Fases 1–3 em `docs/superpowers/plans/`.

## Global Constraints

Todas as das Fases 1–3 continuam valendo (pt-BR, rodapé, só tokens de cor, contraste AA nos 6 temas, `prefers-reduced-motion`, nada pendente público, bloqueado não envia). E mais:

- **Provedor de IA** (`.env.local`, só servidor): `IA_PROVEDOR = "anthropic"` (padrão) ou `"local"`.
  - `local`: `IA_LOCAL_URL` (padrão `http://localhost:1234/v1`, o LM Studio; Ollama é `http://localhost:11434/v1`), `IA_LOCAL_MODELO` (obrigatório; um modelo **com visão**, ex. `qwen2.5-vl-7b-instruct`, `gemma3:12b`, `llama3.2-vision`), `IA_LOCAL_CHAVE` (opcional, enviada como `Authorization: Bearer`). Requisição: `{ model, messages: [system, user com partes text + image_url data:image/jpeg;base64], temperature: 0, response_format: { type: "json_schema", json_schema: { name: "extracao", strict: true, schema: z.toJSONSchema(ExtracaoSchema) } } }`. Se o servidor responder 400 a `json_schema`, repete uma vez com `{ type: "json_object" }` e o esquema no texto do prompt. JSON inválido ou fora do esquema: uma nova tentativa, depois `ErroExtracao("formato")`. Tempo limite de 10 min por chamada. Servidor fora do ar: "Não foi possível falar com a IA local em <url>. O LM Studio/Ollama está aberto e com o modelo carregado?". Custo de API = 0 (o relatório diz "modelo local — sem custo de API"); `--paralelo` padrão 1 no local.
  - O provedor local só funciona onde o servidor do app alcança a URL (no seu computador). Num deploy na nuvem, `localhost` não é o seu PC: o README explica.
- `ANTHROPIC_API_KEY` só no servidor (nunca `NEXT_PUBLIC_`), **não é ativada nesta fase**: sem chave (ou, no local, sem `IA_LOCAL_MODELO`), a câmera mostra "A leitura por câmera ainda não está ativada." e o importador (fora de `--simular`) termina com "Configure a IA em .env.local: ANTHROPIC_API_KEY, ou IA_PROVEDOR=local com IA_LOCAL_MODELO.". Os testes nunca chamam a API real.
- Modelo: `process.env.ANTHROPIC_MODELO ?? "claude-opus-5-5"`; preço usado nas estimativas: US$ 4 / 1M tokens de entrada, US$ 20 / 1M de saída (constantes em `custo.ts`). `output_config.effort: "medium"`, `max_tokens: 16000`, SDK com `maxRetries: 5` (429/529 com espera exponencial).
- A IA **não completa** o ilegível: campo duvidoso vai para `campos_incertos`, só com nomes da lista `CAMPOS_EXTRAIVEIS` (`titulo, nome_original, pais, tipo, categoria, porcoes, tempo_preparo_min, tempo_cozimento_min, dificuldade, ingredientes, passos, dicas`). Nomes fora da lista são descartados.
- Ingredientes e quantidades: fiéis ao texto (`texto_original` guardado). Passos e dicas: **reescritos** com palavras próprias, em português. Texto em outro idioma: traduzido, nome original em `nome_original`.
- Receita de livro mostra a fonte "Adaptado de *<livro>*, p. <página>" (`fonte` = `"<livro>, p. <n>"`). O scan vai para o bucket **privado** `scans` (só moderação lê). Livro marcado "não importar" é pulado pelo importador.
- Ingrediente sem correspondente no cadastro: linha com `ingrediente_id null` e `nome_sugerido`; a receita ganha `ingredientes` em `campos_incertos` e **não pode ser aprovada** (nem em lote) enquanto houver sugestão pendente.
- Foto recortada fica em `scans/recortes/…` (privado) como `imagem_sugerida`; vira `fotos/receitas/<id>.jpg` (público) só quando a receita é aprovada.
- Imagens enviadas à IA: no máximo 1568 px no maior lado, JPEG qualidade 0,85. HEIC é convertido; PDF é rasterizado página a página (150 dpi) para JPEG, para os dois provedores — assim o recorte da foto vale também para PDF.
- Câmera: limite diário `Number(process.env.EXTRACOES_DIA_POR_USUARIO ?? 10)` por usuário (dia em UTC). Passou do limite: "Você atingiu o limite de 10 leituras por câmera hoje. Tente de novo amanhã ou preencha o formulário." (com o número real).
- Importador: `--paralelo N` (padrão 3, máximo 8); `--simular` não chama a IA nem grava nada; retomável pelo `hash` SHA-256 do arquivo.

## Review Focus

1. **Importação interrompida no meio (Ctrl+C, queda de rede) e retomada**: nenhum arquivo concluído é reprocessado, nenhum arquivo fica com metade das receitas, e o arquivo interrompido é refeito. → pgTAP (`gravar_importacao` atômica, hash concluído único) na Task 1 e teste do núcleo com extrator que falha no meio na Task 4.
2. **Resposta da IA fora do esperado** (recusa, `max_tokens`, JSON inválido, `campos_incertos` com nomes inventados, país inexistente, números negativos ou absurdos, recorte fora da imagem): a importação marca o arquivo como `erro` com mensagem, ou normaliza (descarta o inválido e marca incerto) — nunca grava lixo nem derruba o lote inteiro. → testes de `extrair.ts`/`esquema.ts` na Task 2 e de `recorte.ts` na Task 3.
3. **Usuário comum mexendo direto na API**: ler o bucket `scans`, chamar `gravar_importacao`, marcar livro como "não importar", forjar `origem = 'livro'`, apontar `imagem_original` para o arquivo de outro usuário ou passar `campos_incertos` arbitrários no envio pela câmera → recusado ou ignorado. → pgTAP na Task 1.
4. **Aprovar receita com ingrediente só sugerido** (individual ou em lote): recusado com "Resolva os ingredientes sugeridos antes de aprovar."; depois de resolver, aprova e a foto sugerida vira pública. → pgTAP na Task 1 e e2e na Task 6.
6. **IA local fraca ou fora do ar** (servidor desligado, modelo sem visão, resposta que não é JSON, servidor que não aceita `json_schema`): cada página vira `erro` com mensagem clara e o lote segue; o fallback para `json_object` é tentado. → testes de `provedor-local.ts` na Task 2.
5. **Câmera sem chave, acima do limite, ou com foto que não é receita** (extração com zero receitas): mensagem clara e formulário intacto, sem gastar leitura quando a IA nem foi chamada. → teste da action e e2e na Task 5.

---

## Estrutura de arquivos (Fase 4)

```
supabase/migrations/20261207000008_extracao.sql  # lotes, importacoes, livros_bloqueados, extracoes_camera, sugestões, bucket scans, funções
supabase/tests/extracao.test.sql
src/lib/ia/esquema.ts        # ExtracaoSchema (zod), CAMPOS_EXTRAIVEIS, normalizarExtracao
src/lib/ia/prompt.ts         # PROMPT_SISTEMA, montarConteudo(paginas, modo)
src/lib/ia/extrair.ts        # extrairReceitas(cliente, paginas, opcoes) — núcleo
src/lib/ia/custo.ts          # PRECO, custoUsd(uso), estimarTokensImagem(l, a)
src/lib/ia/simulada.ts       # EXTRACAO_SIMULADA, clienteSimulado()
src/lib/ia/provedor-anthropic.ts # provedor Claude (SDK)
src/lib/ia/provedor-local.ts # provedor OpenAI-compatível (LM Studio, Ollama…), via fetch
src/lib/ia/cliente.ts        # server-only: obterProvedorIA() → anthropic | local | simulado | null
src/lib/ia/arquivos.ts       # lerPaginas(buffer, extensao) → Pagina[] (sempre JPEG ≤1568px; PDF rasterizado)
src/lib/ia/recorte.ts        # retanguloEmPixels(caixa, l, a), recortarFoto(jpeg, caixa)
src/lib/ia/ingredientes.ts   # casarIngredientes(nomes, canonicos) → {id}|{sugerido}
src/lib/importacao/nucleo.ts # importarLivros(opcoes, deps) → Relatorio (puro, injetável)
src/lib/importacao/supabase.ts # repositório real (service role)
src/lib/importacao/relatorio.ts # formatarRelatorio(r)
scripts/importar.ts          # CLI: npm run importar -- [--simular] [--livro x] [--paralelo n]
src/app/adicionar/camera-actions.ts, src/components/receitas/CameraReceita.tsx
src/app/admin/importacoes/page.tsx, actions.ts
tests/unit/ia-esquema.test.ts, ia-extrair.test.ts, ia-local.test.ts, ia-custo.test.ts, ia-arquivos.test.ts, ia-ingredientes.test.ts, importacao.test.ts
tests/e2e/camera.spec.ts, admin-importacoes.spec.ts
```

---

### Task 1: Banco — lotes, importações, sugestões e bucket `scans`

**Files:** Create `supabase/migrations/20261207000008_extracao.sql`, `supabase/tests/extracao.test.sql`; Modify `src/lib/supabase/tipos.ts` (regenerado).

**Interfaces — Produces:**
- Tabelas: `lotes(id serial, livro text not null, criado_em)`; `importacoes(id serial, lote_id int fk, arquivo text, pagina int, hash text, status text check in ('processando','concluida','erro'), receitas_geradas int default 0, erro text, tokens_entrada int default 0, tokens_saida int default 0, criado_em)` com índice único parcial `(hash) where status = 'concluida'`; `livros_bloqueados(livro text pk, criado_em, criado_por uuid)`; `extracoes_camera(id serial, usuario_id uuid default auth.uid(), criado_em)`. FK `receitas.lote_id → lotes(id) on delete set null`.
- Colunas: `receita_ingredientes.ingrediente_id` passa a aceitar null + `nome_sugerido text` + check `(ingrediente_id is not null) <> (nome_sugerido is not null)`; `receitas.imagem_sugerida text`.
- RLS: `lotes`, `importacoes`, `livros_bloqueados` só leitura por moderador; `extracoes_camera` insert/select do próprio usuário (não bloqueado).
- Bucket `scans` privado (10 MB, jpeg/png/webp/pdf): select por moderador; escrita só service role.
- `gravar_importacao(imp int, receitas jsonb) returns int` — **só `service_role`**: insere cada receita (`origem 'livro'`, `status 'pendente'`, `lote_id`, `fonte`, `imagem_original`, `imagem_sugerida`, `campos_incertos`), ingredientes com `ingrediente_id` ou `nome_sugerido`, e marca a importação `concluida` com `receitas_geradas`, tudo numa transação; retorna o número de receitas.
- `enviar_receita(dados)` estendido: aceita `origem = 'camera'` (qualquer outro valor vira `'usuario'`), `imagem_original` só se começar com `envios/<auth.uid()>/`, `campos_incertos` filtrado por `CAMPOS_EXTRAIVEIS`, `sugeridos: [{nome, quantidade, unidade}]` gravados como linhas `nome_sugerido` (e `ingredientes` entra em `campos_incertos`).
- `gravar_ingredientes` passa a apagar só as linhas com `ingrediente_id is not null` (as sugestões sobrevivem à edição pelo formulário) e preserva o `texto_original` das linhas que continuam com o mesmo ingrediente (minor diferido da Fase 3).
- `aprovar_receita` levanta `'ingredientes_sugeridos'` se houver linha com `nome_sugerido`; `contar_lote`/`aprovar_lote` também excluem essas receitas.
- `resolver_sugestao(linha int, ingrediente int default null, criar boolean default false) returns int` (moderador): liga a linha a um ingrediente existente ou cria um novo com o `nome_sugerido` (categoria `outros`); quando a receita não tem mais sugestões, tira `ingredientes` de `campos_incertos`. Retorna o `ingrediente_id`.
- `descartar_imagem_sugerida(alvo int)` (moderador); `definir_livro_bloqueado(livro text, bloquear boolean)` (admin).

- [ ] **Step 1: Escrever `extracao.test.sql`** (pgTAP, `plan(…)` exato): anon/usuário não leem `lotes`/`importacoes` (0 linhas) e moderador lê; usuário recebe `42501` em `gravar_importacao`, `resolver_sugestao`, `definir_livro_bloqueado`; moderador recebe `42501` em `definir_livro_bloqueado`; `gravar_importacao` (como `service_role`) cria 2 receitas + 1 linha sugerida e marca `concluida`; segunda importação concluída com o mesmo hash → `23505`; JSON com categoria inválida → erro e **nenhuma** receita criada, importação continua `processando`; `aprovar_receita` com sugestão → `ingredientes_sugeridos`; `aprovar_lote` não conta a receita com sugestão; `resolver_sugestao(criar => true)` cria o ingrediente, limpa `ingredientes` dos incertos e aí aprova; `enviar_receita` com `origem 'livro'` grava `'usuario'`, com `imagem_original` de outro usuário → `imagem_original` null, com `campos_incertos ['titulo','hackeado']` grava `{titulo}`; `extracoes_camera`: usuário insere a própria e não vê a de outro; usuário não lê objetos de `scans`, moderador lê.
- [ ] **Step 2:** `npx supabase test db` → FAIL (tabelas inexistentes).
- [ ] **Step 3:** escrever a migration (funções `security definer`, `set search_path = ''`, `revoke … from public, anon`; `gravar_importacao` com `grant execute … to service_role` apenas).
- [ ] **Step 4:** `npx supabase db reset && npm run admin:criar && npx supabase test db` → todos os arquivos `ok`; `npx supabase gen types typescript --local > src/lib/supabase/tipos.ts`; `npm run typecheck` → 0 erros.
- [ ] **Step 5:** commit `feat: banco da extração (lotes, importações, sugestões, scans)`.

### Task 2: Núcleo de extração e provedores (Claude e local)

**Files:** Create `src/lib/ia/{esquema,prompt,extrair,custo,simulada,cliente,provedor-anthropic,provedor-local}.ts`, `tests/unit/ia-esquema.test.ts`, `ia-extrair.test.ts`, `ia-local.test.ts`, `ia-custo.test.ts`; Modify `package.json` (`@anthropic-ai/sdk`).

**Interfaces — Produces:**
- `ExtracaoSchema` (zod, sem `min/max` — restrições validadas depois): `{ receitas: ReceitaExtraida[] }`, `ReceitaExtraida = { titulo, nome_original: string|null, pais_codigo: string|null (ISO-2), tipo: "doce"|"salgado", categoria: <enum categoria_receita>, porcoes, tempo_preparo_min, tempo_cozimento_min: number|null, dificuldade: <enum>|null, ingredientes: {texto_original, nome, quantidade: number|null, unidade, observacao: string|null, opcional: boolean}[], passos: string[], dicas: string|null, campos_incertos: string[], prato_sugerido: string|null, foto: {x,y,largura,altura}|null (frações 0–1), continua_na_proxima_pagina: boolean }`.
- `normalizarExtracao(bruto, paisesValidos: Set<string>): Extracao` — descarta `campos_incertos` fora de `CAMPOS_EXTRAIVEIS`; país desconhecido → `null` + `pais` incerto; inteiros negativos/>10000 → `null` + incerto; receita sem título ou sem passos e sem ingredientes é descartada; `foto` fora de [0,1] ou com área < 1% → `null`.
- `interface ProvedorIA { nome: "anthropic" | "local" | "simulado"; modelo: string; paraleloPadrao: number; gerar(req: { sistema: string; instrucao: string; paginas: Pagina[] }): Promise<{ bruto: unknown | null; parada: "ok" | "recusa" | "limite_tokens"; uso: Uso }> }`.
- `criarProvedorAnthropic(cliente: { beta: { messages: { parse } } }, modelo)` — requisição Claude (abaixo); `criarProvedorLocal({ url, modelo, chave?, fetch })` — requisição OpenAI-compatível (Global Constraints).
- `type Pagina = { tipo: "image/jpeg"; base64: string }`; `type Uso = { entrada: number; saida: number }`.
- `extrairReceitas(provedor, paginas, opcoes: { paises: Set<string>; modo: "pagina" | "continuacao" }): Promise<{ extracao: Extracao; uso: Uso }>`; lança `ErroExtracao(codigo: "recusa" | "limite_tokens" | "formato" | "conexao", mensagem)`.
- `custoUsd({entrada, saida}, provedor) → number` (0 para `local` e `simulado`); `estimarTokensImagem(largura, altura) → number` (= `ceil(l*a/750)` após reduzir a 1568 px); `ESTIMATIVA_SAIDA_POR_PAGINA = 2500`, `ESTIMATIVA_PROMPT = 1800`.
- `obterProvedorIA(): ProvedorIA | null` (server-only): `IA_SIMULADA=1` e `NODE_ENV !== "production"` → simulado; `IA_PROVEDOR=local` → local (sem `IA_LOCAL_MODELO` → `null`); senão Anthropic (sem `ANTHROPIC_API_KEY` → `null`). `descreverProvedorIA()` → texto para o painel e o relatório ("Claude (claude-opus-5-5)", "IA local: qwen2.5-vl-7b em http://localhost:1234/v1").

- [ ] **Step 1: testes**: `normalizarExtracao` (cada regra acima com um caso); `criarProvedorAnthropic` com SDK falso: a requisição tem `model "claude-opus-5-5"`, `max_tokens 16000`, `fallbacks "default"`, `output_config.effort "medium"`, `output_config.format` presente e um bloco `image` por página; `stop_reason "refusal"` → parada `recusa`, `"max_tokens"` → `limite_tokens`. `criarProvedorLocal` com `fetch` falso (`ia-local.test.ts`): POST em `<url>/chat/completions` com `model`, `temperature 0`, imagens como `image_url` `data:image/jpeg;base64,…`, `response_format.type "json_schema"` e `Authorization` só quando há chave; resposta 400 → segunda chamada com `json_object`; conteúdo que não é JSON → uma nova tentativa e depois `bruto null`; `finish_reason "length"` → `limite_tokens`; `fetch` rejeitado (ECONNREFUSED) → `ErroExtracao("conexao")` com a URL na mensagem; JSON dentro de bloco ```json é aceito. `extrairReceitas` com provedor falso: modo `continuacao` pede "apenas a receita que começa na primeira imagem"; `recusa` → `ErroExtracao("recusa")`, `limite_tokens` → `"limite_tokens"`, `bruto` fora do esquema → `"formato"`; uso devolvido. `custoUsd({entrada: 1_000_000, saida: 1_000_000}, "anthropic") === 24` e `=== 0` para `"local"`; `estimarTokensImagem(3136, 2000) === 1046`.
- [ ] **Step 2:** `npx vitest run tests/unit/ia-*.test.ts` → FAIL (módulos inexistentes).
- [ ] **Step 3:** `npm i @anthropic-ai/sdk` (1.18 confirmado: `@anthropic-ai/sdk/helpers/beta/zod` exporta `betaZodOutputFormat`, usa `zod/v4`; `BetaFallbacksParam` aceita `"default"`). O cliente real chama `client.beta.messages.parse({ model, max_tokens: 16000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "medium", format: betaZodOutputFormat(ExtracaoSchema) }, system, messages })`. Provedor local com `fetch` nativo (sem SDK extra) e `AbortSignal.timeout(600_000)`. Implementar. Prompt em pt-BR com as regras da spec 8.3 (não completar, reescrever passos/dicas, ingredientes fiéis, traduzir, várias receitas por página, caixa da foto, continuação).
- [ ] **Step 4:** testes → PASS; `npm run typecheck`.
- [ ] **Step 5:** commit `feat: núcleo de extração de receitas (Claude ou IA local)`.

### Task 3: Arquivos de página e recorte da foto

**Files:** Create `src/lib/ia/arquivos.ts`, `src/lib/ia/recorte.ts`, `src/lib/ia/ingredientes.ts`, `tests/unit/ia-arquivos.test.ts`, `tests/unit/ia-ingredientes.test.ts`; Modify `package.json` (`sharp`, `pdfjs-dist`, `@napi-rs/canvas`, `heic-convert`; `pdf-lib` só como devDependency para gerar o PDF de teste).

**Interfaces — Produces:**
- `TIPOS_ACEITOS = [".jpg", ".jpeg", ".png", ".heic", ".pdf"]`; `lerPaginas(dados: Buffer, extensao: string): Promise<PaginaArquivo[]>` com `PaginaArquivo = Pagina & { numero: number; largura?: number; altura?: number; bytes: Buffer }` — imagem → 1 página JPEG ≤1568 px; PDF → uma página JPEG por folha (renderizada a 150 dpi com `pdfjs-dist` em `@napi-rs/canvas`, depois reduzida).
- `retanguloEmPixels(caixa, largura, altura) → {left, top, width, height}` (arredondado, recortado aos limites); `recortarFoto(jpeg: Buffer, caixa) → Promise<Buffer>` (JPEG 0,85).
- `casarIngredientes(itens: {nome}[], canonicos: {id, nome, sinonimos}[]) → ({ ingrediente_id } | { nome_sugerido })[]` — compara sem acento e minúsculo, por nome, sinônimo e singular simples (remove "s" final).

- [ ] **Step 1: testes** com imagens geradas por `sharp` (4000×3000 PNG → 1 página JPEG 1568×1176); PDF de 2 folhas gerado com `pdf-lib` → 2 páginas `image/jpeg` com largura e altura; extensão `.gif` → erro "Formato não suportado: .gif"; `retanguloEmPixels({x:0.9,y:0.9,largura:0.5,altura:0.5}, 1000, 800)` → `{left:900, top:720, width:100, height:80}`; `recortarFoto` devolve JPEG das dimensões do retângulo; `casarIngredientes` acha "Tomates" → tomate, "cebolinha verde" por sinônimo e devolve `nome_sugerido` para "flor de sal".
- [ ] **Step 2:** `npx vitest run tests/unit/ia-arquivos.test.ts tests/unit/ia-ingredientes.test.ts` → FAIL.
- [ ] **Step 3:** `npm i sharp pdfjs-dist @napi-rs/canvas heic-convert && npm i -D pdf-lib` (se `pdfjs-dist` não renderizar no Node 24 do projeto, ledger e alternativa `pdf-to-img`); implementar (HEIC via `heic-convert` → JPEG → `sharp`; sem teste unitário de HEIC: gerar HEIC exige codificador que o projeto não tem — ledger).
- [ ] **Step 4:** testes → PASS.
- [ ] **Step 5:** commit `feat: leitura de páginas (JPG, PNG, HEIC, PDF), recorte e ligação de ingredientes`.

### Task 4: Importador em lote retomável

**Files:** Create `src/lib/importacao/{nucleo,supabase,relatorio}.ts`, `scripts/importar.ts`, `tests/unit/importacao.test.ts`; Modify `package.json` (`"importar": "tsx scripts/importar.ts"`), `README.md` (seção "Importar livros escaneados"), `receitas-escaneadas/LEIA-ME.md`, `.env.example` (`IA_PROVEDOR=anthropic`, `ANTHROPIC_API_KEY=`, `ANTHROPIC_MODELO=`, `IA_LOCAL_URL=http://localhost:1234/v1`, `IA_LOCAL_MODELO=`, `IA_LOCAL_CHAVE=`, `EXTRACOES_DIA_POR_USUARIO=10`).

**Interfaces — Consumes:** Task 1 `gravar_importacao`, Task 2 `extrairReceitas`/`custoUsd`, Task 3 `lerPaginas`/`recortarFoto`/`casarIngredientes`.
**Produces:**
- `interface RepositorioImportacao { livrosBloqueados(): Promise<Set<string>>; hashesConcluidos(): Promise<Set<string>>; criarLote(livro): Promise<number>; iniciar(loteId, arquivo, pagina, hash): Promise<number>; salvarScan(caminho, bytes, tipo): Promise<void>; concluir(impId, receitas: ReceitaParaGravar[], uso): Promise<number>; falhar(impId, erro, uso): Promise<void>; paises(): Promise<Set<string>>; ingredientes(): Promise<Canonico[]> }`.
- `importarLivros(opcoes: { raiz: string; livro?: string; paralelo: number; simular: boolean }, deps: { repo; provedor: ProvedorIA | null (null só com `simular`); lerArquivo: (caminho) => Promise<Buffer>; listar: (raiz) => Promise<{livro, arquivo}[]>; log: (linha) => void }): Promise<Relatorio>` com `Relatorio = { arquivos, paginas, puladas, bloqueados, concluidas, erros: {arquivo, mensagem}[], receitas, tokens: {entrada, saida}, custoUsd, simulado }`.
- Unidade de trabalho = uma **página** (arquivo de imagem = 1 página; PDF = N), hash = SHA-256 dos bytes da página. Páginas de um livro em ordem de nome de arquivo e número; pool de `paralelo` trabalhos. Receita com `continua_na_proxima_pagina` (a última da página) dispara uma extração `continuacao` com aquela página e a seguinte (até 3 páginas); a receita juntada substitui a incompleta; sem página seguinte, a incompleta é gravada com `passos` incerto. A extração normal da página seguinte é instruída a **omitir** o trecho de receita que começa na página anterior, por isso não há duplicata.
- Caminhos: scan em `scans/<livro>/<hash>.jpg`, recorte em `scans/recortes/<hash>-<n>.jpg`; `fonte = "<livro>, p. <número da página no livro = índice 1-based na ordem>"`.

- [ ] **Step 1: testes do núcleo** com repositório e extrator em memória: pula hash concluído e livro bloqueado; `--simular` não chama o provedor nem `iniciar` e estima custo (0 com provedor local) com `estimarTokensImagem`; erro do extrator numa página → essa página `falhar`, as outras concluem, relatório lista o erro; continuação junta a página 1 e 2 e grava 1 receita (não 2); nunca há mais que `paralelo` extrações simultâneas; relatório soma tokens e custo; o cabeçalho do relatório diz qual provedor/modelo foi usado; sem `--paralelo`, usa `provedor.paraleloPadrao` (3 Claude, 1 local). Rodar de novo depois de um erro reprocessa só a página com erro.
- [ ] **Step 2:** `npx vitest run tests/unit/importacao.test.ts` → FAIL.
- [ ] **Step 3:** implementar núcleo, repositório Supabase (service role, lê `.env.local` via `process.loadEnvFile`) e CLI (argumentos, Ctrl+C: termina os trabalhos em andamento e imprime o relatório parcial).
- [ ] **Step 4:** testes → PASS; fumaça: copiar 2 imagens de teste para `receitas-escaneadas/teste-fumaca/`, `IA_SIMULADA=1 npm run importar -- --livro teste-fumaca` → relatório "2 páginas, 2 concluídas"; rodar de novo → "2 puladas"; `npm run importar -- --simular` → estimativa sem gravar. Apagar a pasta e os dados de fumaça.
- [ ] **Step 5:** commit `feat: importador em lote retomável com relatório de custo`.

### Task 5: Câmera no formulário

**Files:** Create `src/components/receitas/CameraReceita.tsx`, `src/app/adicionar/camera-actions.ts`, `src/lib/ia/para-formulario.ts`, `tests/unit/ia-para-formulario.test.ts`, `tests/e2e/camera.spec.ts`; Modify `src/components/receitas/FormReceita.tsx` (troca o botão "Em breve" pelo componente; campos ocultos `origem`, `imagem_original`, `incertos`, `sug_nome/sug_qtd/sug_un`), `src/lib/receitas/envio.ts` (schema + `paraPayload` com `origem`, `imagem_original`, `campos_incertos`, `sugeridos`), `playwright.config.ts` (`webServer.env.IA_SIMULADA = "1"`).

**Interfaces — Consumes:** Task 1 `enviar_receita` estendido e `extracoes_camera`; Task 2 `obterClienteIA`/`extrairReceitas`; Task 3 `lerPaginas`/`casarIngredientes`.
**Produces:**
- `paraValoresDoFormulario(receita: ReceitaExtraida, casados) → { valores: ValoresReceita; sugeridos: {nome, quantidade, unidade}[]; incertos: string[] }`.
- `extrairDaFoto(caminho: string): Promise<{ ok: true; valores; sugeridos; incertos; caminho; outras: number } | { ok: false; erro: string }>` — confere login, não bloqueado, `caminho` em `envios/<uid>/`, chave/simulado, limite diário (só registra em `extracoes_camera` quando vai chamar a IA), baixa o arquivo, extrai, usa a primeira receita; zero receitas → "Não encontramos uma receita nesta foto. Tente outra foto, com a página inteira e boa luz."; `outras` > 0 → aviso "A foto tem mais N receita(s); envie uma de cada vez.".
- UI: botão "📷 Fotografar página" (`<input type="file" accept="image/*" capture="environment">` com rótulo), reduz no navegador (`reduzirImagem`), sobe para `envios/<uid>/scan-<uuid>.jpg`, mostra "Lendo a receita…" (`role="status"`, com o efeito "laser de leitura" desligado em `prefers-reduced-motion`), preenche o formulário (remonta com `key`) e lista os ingredientes não encontrados: "Não achamos no cadastro: X, Y. Eles vão para a moderação junto com a receita." Campos incertos ganham a classe `incerto` e a nota "Confira os campos destacados.".

- [ ] **Step 1: testes**: unitário de `paraValoresDoFormulario` (mapeia campos, passos, ingredientes casados com quantidade/unidade, sugeridos separados, `incertos` repassados); e2e `camera.spec.ts` (com `IA_SIMULADA`): usuário logado anexa `JPEG_TESTE` no input "Fotografar página" → título da extração simulada aparece em "Nome da receita", aviso de ingrediente não encontrado, envia → em `/perfil` aparece pendente; no banco `origem = 'camera'`, `imagem_original` em `envios/<uid>/`, `campos_incertos` da simulação e 1 linha `nome_sugerido`; com 10 registros de hoje em `extracoes_camera` (inseridos via service role) → mensagem de limite e nenhum registro novo.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `npx vitest run` e `npx playwright test tests/e2e/camera.spec.ts tests/e2e/adicionar.spec.ts` → PASS.
- [ ] **Step 5:** commit `feat: câmera preenche o formulário de receita`.

### Task 6: Painel — importações, sugestões e foto recortada

**Files:** Create `src/app/admin/importacoes/page.tsx`, `actions.ts`, `tests/e2e/admin-importacoes.spec.ts`; Modify `src/app/admin/layout.tsx` (link "Importações"), `src/app/admin/page.tsx` (cartão de importações com erro), `src/app/admin/receitas/[id]/page.tsx` e `actions.ts` (sugestões, foto sugerida, PDF), `src/lib/moderacao/consultas.ts` (`urlPrivada(caminho)` para `scans/` e `envios/`, `lotesImportacao()`, `errosImportacao(lote)`, `sugestoesDaReceita(id)`), `src/lib/moderacao/mensagens.ts`, `src/app/receitas/[slug]/page.tsx` (fonte "Adaptado de *X*, p. N" quando `origem = 'livro'`).

**Interfaces — Consumes:** Task 1 (`resolver_sugestao`, `descartar_imagem_sugerida`, `definir_livro_bloqueado`, `ingredientes_sugeridos`).
**Produces:**
- `/admin/importacoes`: tabela de lotes (livro, data, páginas, concluídas, com erro, receitas, custo estimado em US$) com link "Ver receitas" (`/admin/receitas?lote=<id>`); lista dos erros do lote; seção "Livros" com os livros já importados e bloqueados e o botão "Não importar"/"Voltar a importar" (só admin; moderador vê sem botão).
- Detalhe da receita: seção "Ingredientes sugeridos pela IA" — cada linha com "Criar ingrediente “<nome>”" e "Ligar a existente" (seletor canônico); "Foto sugerida" (imagem assinada) com "Descartar foto". O topo de `/admin/importacoes` mostra o provedor ativo (`descreverProvedorIA()`).
- Aprovar (individual e em lote): depois do `rpc`, para cada receita aprovada com `imagem_sugerida` e sem `imagem`, o servidor (após conferir `eh_moderador`) copia o arquivo para `fotos/receitas/<id>.jpg` com service role e grava `imagem`. Erro `ingredientes_sugeridos` → "Resolva os ingredientes sugeridos antes de aprovar.".

- [ ] **Step 1: e2e**: semear (service role) um lote com 1 importação concluída, 1 com erro e uma receita com 1 sugestão e `imagem_sugerida` (JPEG em `scans/recortes/`); moderador vê o lote e o erro; "Aprovar" mostra a mensagem de sugestões; "Criar ingrediente" resolve; "Aprovar" publica e a página pública mostra a foto (`fotos/receitas/<id>.jpg`) e "Adaptado de"; admin marca o livro "Não importar" e o botão vira "Voltar a importar"; moderador não vê o botão.
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `npx playwright test tests/e2e/admin-importacoes.spec.ts tests/e2e/admin-receitas.spec.ts` → PASS.
- [ ] **Step 5:** commit `feat: painel de importações, sugestões de ingredientes e foto recortada`.

### Task 7: Verificação final da Fase 4

**Files:** Modify `tests/e2e/qualidade.spec.ts` (`/admin/importacoes` nas páginas logadas; `/adicionar` com o aviso da câmera no celular), `README.md` (seção "Extração com IA": escolher o provedor; Claude — chave, custo, limite; **IA local** — passo a passo para LM Studio (baixar um modelo com visão, aba Developer → Start Server, porta 1234) e Ollama (`ollama pull qwen2.5vl` / `gemma3`, porta 11434), `IA_LOCAL_*`, aviso de que modelos pequenos erram mais e que a moderação revisa tudo; `IA_SIMULADA`), `src/app/privacidade/page.tsx` (o texto sobre IA passa a dizer "provedor de IA (Anthropic, ou um modelo rodando no servidor do próprio site)").

- [ ] **Step 1:** adicionar as páginas novas aos testes de contraste (6 temas) e celular.
- [ ] **Step 2:** `npm run lint` (0 erros), `npm run typecheck`, `npx vitest run`, `npx supabase test db`, `npx playwright test` → tudo verde (anotar contagens).
- [ ] **Step 3:** commit `test: verificação final da Fase 4`.
