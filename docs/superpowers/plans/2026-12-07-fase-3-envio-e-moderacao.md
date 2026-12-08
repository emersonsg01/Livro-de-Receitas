# Fase 3 — Envio e moderação: plano de implementação

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: superpowers:executing-plans (escolhido "Nativo"). Os passos usam checkbox (`- [ ]`).

**Objetivo:** usuários enviam receitas (formulário) e fotos "Eu fiz!"; tudo entra como pendente; o painel `/admin` tem fila de receitas e fotos, aprovar/rejeitar com motivo, aprovação em lote sem incertezas, edição de receita aprovada via `revisao_de`, juntar duas pendentes, ligar a um prato-mãe, mesclar ingredientes, sinônimos/famílias e gestão de usuários.

**Arquitetura:** as regras de moderação moram no banco, em funções `security definer` que conferem o papel (`eh_moderador()`/`eh_admin()`) e fazem cada operação numa transação (enviar receita com ingredientes, aprovar revisão substituindo a original, juntar, mesclar, aprovar em lote). As páginas chamam essas funções por `supabase.rpc` em Server Actions. Fotos sobem para um bucket **privado** `envios` e, ao serem aprovadas, o servidor copia o arquivo para o bucket **público** `fotos`: nada pendente tem URL pública.

**Tecnologias:** Next.js 16.5 (App Router, Server Actions), Supabase Postgres + Storage, pgTAP, zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-07-livro-de-receitas-design.md` (2.5, 2.6, 2.8, 4, 8.1, 8.5, 8.6, 8.8). Planos anteriores: Fase 1 `docs/superpowers/plans/2026-12-07-livro-de-receitas.md`, Fase 2 `docs/superpowers/plans/2026-12-07-fase-2-receitas-e-busca.md`.

## Global Constraints

Todas as das Fases 1 e 2 continuam valendo (pt-BR, rodapé em todas as rotas, só tokens de cor, contraste AA nos 6 temas, `prefers-reduced-motion` sem animação, chaves secretas só no servidor, o público só vê `aprovada`). E mais:

- **Nada pendente aparece para o público**: nem receita, nem foto, nem arquivo de imagem (bucket `envios` é privado; só o dono e a moderação leem).
- Todo envio de usuário entra como `pendente`, com `autor_id`/`usuario_id = auth.uid()`. Usuário **bloqueado** (`profiles.bloqueado`) não envia nada: o banco recusa com o erro `'bloqueado'` e a tela mostra "Sua conta está bloqueada para envios. Fale com a moderação.".
- Editar uma receita aprovada cria uma linha `pendente` com `revisao_de = <id da original>`; a original segue no ar até a aprovação, quando a edição substitui o conteúdo da original (mesmo `id` e `slug`) e a linha da revisão é apagada.
- Aprovação em lote só atua em receitas `pendente` com `campos_incertos = '{}'` e sempre passa por uma confirmação que mostra a quantidade.
- Gestão de papéis e bloqueio: só **admin**. Moderador vê a lista de usuários, mas não altera. Ninguém altera o próprio papel nem se bloqueia.
- Imagens enviadas são redimensionadas no navegador para no máximo 1600 px no maior lado, JPEG qualidade 0,85, e o servidor recusa arquivos acima de 5 MB ou fora de `image/jpeg|png|webp`.
- O formulário só aceita ingredientes do cadastro canônico (seletor da Fase 2). Ingrediente que falta é criado pela moderação em `/admin/ingredientes`; a IA sugerir ingredientes novos é da Fase 4.

## Review Focus

1. **Usuário comum chamando as funções de moderação direto pela API** (`rpc('aprovar_receita')`, `rpc('mesclar_ingredientes')`…): erro `42501`, nada muda. → pgTAP na Task 1.
2. **Edição de receita aprovada por quem não é o autor** (ou de uma receita pendente de outro): recusada; e a URL `/receitas/<slug>/editar` de receita alheia dá 404. → pgTAP na Task 1 e e2e na Task 2.
3. **Foto pendente pelo link direto**: o arquivo no bucket `envios` não abre sem sessão de dono ou moderador; só depois de aprovada vira URL pública em `fotos`. → pgTAP (storage.objects) na Task 1 e e2e na Task 3.
4. **Aprovação em lote com receitas de campos incertos ou revisões no meio**: só as sem incerteza são aprovadas, o número confirmado bate com o aprovado, e revisões aprovadas em lote substituem a original corretamente. → pgTAP na Task 1 e e2e na Task 5.
5. **Mesclar um ingrediente em si mesmo ou em um descendente; juntar uma receita com ela mesma ou com uma aprovada**: recusado com mensagem, sem perda de dados. → pgTAP na Task 1.

---

## Estrutura de arquivos (Fase 3)

```
supabase/
  migrations/20261207000006_moderacao.sql   # colunas, RLS de revisão, funções de moderação, buckets e políticas de storage
  tests/moderacao.test.sql                  # funções e RLS da moderação
  tests/storage.test.sql                    # políticas dos buckets
src/
  lib/receitas/envio.ts                     # receitaSchema (zod) e paraPayload(form) → jsonb do enviar_receita
  lib/imagens/reduzir.ts                    # reduzirImagem(file) no navegador (canvas → JPEG)
  lib/imagens/validar.ts                    # validarArquivoImagem(tipo, tamanho)
  lib/moderacao/consultas.ts                # server-only: fila, contagens, detalhe, usuários
  components/receitas/FormReceita.tsx       # formulário (cliente): campos, linhas de ingredientes, passos
  components/receitas/EnviarFoto.tsx        # "Eu fiz!" (cliente)
  components/receitas/GaleriaFotos.tsx
  components/admin/…                        # tabelas e botões do painel (ConfirmarLote, MotivoRejeicao…)
  app/adicionar/page.tsx, actions.ts
  app/receitas/[slug]/editar/page.tsx, actions.ts
  app/receitas/[slug]/fotos/actions.ts
  app/admin/layout.tsx, page.tsx            # painel: resumo e navegação
  app/admin/receitas/page.tsx, [id]/page.tsx, actions.ts
  app/admin/fotos/page.tsx, actions.ts
  app/admin/ingredientes/page.tsx, actions.ts
  app/admin/usuarios/page.tsx, actions.ts
  styles/admin.css, styles/formularios.css
tests/
  unit/envio.test.ts  unit/imagens.test.ts
  e2e/adicionar.spec.ts  e2e/fotos.spec.ts  e2e/meus-envios.spec.ts  e2e/admin-receitas.spec.ts  e2e/admin-gestao.spec.ts
```

---

### Task 1: Banco da moderação (funções, RLS de revisão, buckets)

**Files:** Create `supabase/migrations/20261207000006_moderacao.sql`, `supabase/tests/moderacao.test.sql`, `supabase/tests/storage.test.sql`. Modify `src/lib/supabase/tipos.ts` (regerar com `npx supabase gen types typescript --local`).

**Interfaces — Produces (SQL):**
- Colunas: `profiles.bloqueado boolean not null default false`; `receitas.motivo_rejeicao text`; `receitas.revisado_em timestamptz`; `fotos_pratos.motivo_rejeicao text`. O gatilho `proteger_profiles` passa a impedir não-admin de mudar `bloqueado`.
- `eh_bloqueado() returns boolean` (security definer, stable): o usuário atual está bloqueado.
- RLS: as políticas de `insert` de `receitas` e `fotos_pratos` ganham `and not public.eh_bloqueado()`. Nova política de `insert` em receitas para revisão: `revisao_de is not null` exige que a original seja `aprovada` e do mesmo `autor_id = auth.uid()`. O autor pode `update`/`delete` a própria receita **pendente** (corrigir antes da revisão); aprovada, só moderação.
- Índice único parcial `receitas_uma_revisao_por_original on receitas(revisao_de) where status = 'pendente'` (uma edição pendente por receita; a segunda dá erro `23505`, que a tela traduz como "Já existe uma edição desta receita aguardando revisão.").
- Funções (todas `security definer`, `set search_path = ''`, `grant execute … to authenticated`, revogadas de `public, anon`):
  - `enviar_receita(dados jsonb) returns int`: grava receita (`pendente`, `origem 'usuario'`, `autor_id = auth.uid()`) e `receita_ingredientes` numa transação; `dados.revisao_de` opcional. Chaves: `titulo, nome_original, descricao, pais_codigo, tipo, categoria, porcoes, tempo_preparo_min, tempo_cozimento_min, dificuldade, passos[], dicas, prato_id, imagem, revisao_de, ingredientes[{ingrediente_id, quantidade, unidade, observacao, opcional}]`. Bloqueado → exceção `'bloqueado'`. Sem login → `42501`. Revisão de receita alheia ou não aprovada → `42501`. Roda as checagens da RLS explicitamente (é definer).
  - `aprovar_receita(alvo int) returns int` (moderador): sem `revisao_de` → `status 'aprovada'`, `aprovado_por`, `revisado_em`, `motivo_rejeicao null`; com `revisao_de` → copia os campos de conteúdo para a original, troca os `receita_ingredientes` da original pelos da revisão, apaga a revisão e devolve o id da original.
  - `rejeitar_receita(alvo int, motivo text)` (moderador; motivo obrigatório, 3–500 caracteres) → `status 'rejeitada'`.
  - `aprovar_lote(lote int default null) returns int` (moderador): aprova (pela mesma lógica de `aprovar_receita`) todas as `pendente` com `campos_incertos = '{}'` e `lote_id` igual ao filtro quando informado; devolve quantas. `contar_lote(lote int default null) returns int`: quantas seriam aprovadas (a tela mostra esse número na confirmação).
  - `juntar_receitas(principal int, outra int)` (moderador): ambas `pendente` e diferentes; acrescenta os ingredientes (pulando ingrediente já presente) e os passos da outra ao fim da principal, une `campos_incertos`, apaga a outra.
  - `ligar_prato(alvo int, prato int)`, `criar_prato(nome text, descricao text) returns int` (moderador; prato criado já `aprovada`).
  - `mesclar_ingredientes(manter int, remover int)` (moderador): recusa `manter = remover` e `manter` descendente de `remover` (exceção `'mescla_invalida'`); repassa `receita_ingredientes` (sem duplicar na mesma receita), filhos (`pai_id`) e acrescenta `remover.nome` + sinônimos aos sinônimos de `manter`; apaga `remover`.
  - `salvar_receita_moderacao(alvo int, dados jsonb)` (moderador): mesma forma de `dados` do `enviar_receita`; troca os campos e os ingredientes da receita, mantendo `status`, autor e slug.
  - `definir_usuario(alvo uuid, novo_papel papel_usuario, bloquear boolean)` (só admin; `alvo = auth.uid()` → `'proprio_usuario'`).
  - `listar_usuarios(q text default null, limite int default 50, deslocamento int default 0)` (moderador): `user_id, email, nome, sobrenome, papel, bloqueado, criado_em, envios bigint` (lê `auth.users.email`).
- Storage (na migração, `insert into storage.buckets`): `envios` (privado, 5 MB, `image/jpeg,image/png,image/webp`) e `fotos` (público, mesmos limites). Políticas em `storage.objects`:
  - `envios`: `insert` autenticado e não bloqueado quando `(storage.foldername(name))[1] = auth.uid()::text`; `select` pelo dono da pasta ou `eh_moderador()`; `delete` pelo dono ou moderação.
  - `fotos`: leitura pública; escrita só `eh_moderador()` (o servidor copia com a service role).

- [ ] **Step 1: Escrever `supabase/tests/moderacao.test.sql`** (deve falhar). Casos, com usuários de teste criados em `auth.users` e `request.jwt.claims` trocado por `set local`:
  - comum chama `enviar_receita` → id novo `pendente`, com `autor_id` dele e 2 ingredientes;
  - bloqueado chama `enviar_receita` → `throws_ok … 'bloqueado'`;
  - comum envia revisão da própria aprovada → ok; a original segue `aprovada` e inalterada; segunda revisão pendente → `23505`;
  - comum envia revisão de receita de outro → `42501` (Review Focus 2);
  - comum chama `aprovar_receita`, `aprovar_lote`, `mesclar_ingredientes`, `definir_usuario` → `42501` (Review Focus 1);
  - moderador aprova a revisão → original com o título novo, ingredientes da revisão, revisão apagada, mesmo `slug`;
  - `rejeitar_receita` sem motivo → erro; com motivo → `rejeitada` e `motivo_rejeicao` gravado;
  - lote com 3 pendentes (1 com `campos_incertos = '{quantidade}'`, 1 revisão sem incerteza): `contar_lote()` = 2 e `aprovar_lote()` = 2; a incerta continua pendente; a revisão substituiu a original (Review Focus 4);
  - `juntar_receitas(x, x)` e com uma aprovada → erro; com duas pendentes → passos e ingredientes somados, sem duplicar (Review Focus 5);
  - `mesclar_ingredientes(a, a)` e em descendente → `'mescla_invalida'`; mesclar "aipim2" em "mandioca" → receitas repassadas, sinônimo acrescentado (Review Focus 5);
  - comum chama `salvar_receita_moderacao` → `42501`; moderador troca título e ingredientes;
  - moderador chama `definir_usuario` → `42501`; admin em si mesmo → `'proprio_usuario'`; admin promove → `papel = 'moderador'`.
- [ ] **Step 2: Escrever `supabase/tests/storage.test.sql`** (deve falhar): dono insere em `envios/<uid>/a.jpg` → ok; insere em pasta de outro → falha de RLS; anon e outro usuário não leem o objeto (`select count(*)` = 0); moderador lê; anon não insere em `fotos` (Review Focus 3).
- [ ] **Step 3: Rodar** `npx supabase test db`. Esperado: FAIL nos dois arquivos novos (funções e buckets não existem).
- [ ] **Step 4: Escrever a migração** com o que está em Interfaces.
- [ ] **Step 5: Rodar** `npx supabase db reset && npx supabase test db && npm run admin:criar`. Esperado: `All tests successful`.
- [ ] **Step 6: Regerar os tipos e commit** `feat: banco da moderação (envio, revisão, lote, junção, mescla, usuários e buckets)`.

---

### Task 2: Adicionar receita e editar receita aprovada

**Files:** Create `src/lib/receitas/envio.ts`, `src/components/receitas/FormReceita.tsx`, `src/app/adicionar/page.tsx`, `src/app/adicionar/actions.ts`, `src/app/receitas/[slug]/editar/page.tsx`, `src/app/receitas/[slug]/editar/actions.ts`, `src/styles/formularios.css`. Modify `src/app/receitas/[slug]/page.tsx` (botão "Editar receita" para o autor de receita aprovada; aviso "Sua edição está aguardando revisão" quando houver revisão pendente). Test `tests/unit/envio.test.ts`, `tests/e2e/adicionar.spec.ts`.

**Interfaces:**
- Consumes: `enviar_receita` (Task 1); `SeletorIngredientes` (Fase 2, reaproveitado no modo "um ingrediente por linha"); `CATEGORIAS`, `DIFICULDADES`, rótulos (`lib/receitas/tipos.ts`).
- Produces:
  - `receitaSchema` (zod): `titulo` 3–120; `nomeOriginal?` ≤120; `descricao?` ≤500; `paisCodigo` 2 letras; `tipo` ∈ tipo_receita; `categoria` ∈ CATEGORIAS; `porcoes?` 1–100; `tempoPreparo?`, `tempoCozimento?` 0–1440; `dificuldade?`; `ingredientes` 1–60 itens `{ingredienteId int>0, quantidade? >0, unidade? ≤20, observacao? ≤80, opcional bool}`; `passos` 1–30 itens, cada um 3–1000 caracteres após `trim`, vazios descartados; `dicas?` ≤1000; `pratoId?`. Mensagens em pt-BR ("Dê um nome à receita.", "Adicione pelo menos um ingrediente.", "Escreva pelo menos um passo.").
  - `lerFormReceita(form: FormData): unknown` (campos repetidos `ing_id[]`, `ing_qtd[]`, `ing_un[]`, `ing_obs[]`, `ing_opc[]`, `passo[]`) e `paraPayload(r: ReceitaValida, revisaoDe?: number): Record<string, unknown>` com as chaves do `enviar_receita`.
  - `enviarReceita(estado, form): Promise<{ erro?: string; campos?: Record<string,string> }>` em `adicionar/actions.ts`; sucesso → `redirect('/perfil?enviada=1')`. `enviarEdicao` igual, com `revisao_de`.
  - `/adicionar`: só logado (o portão da Fase 1 já manda visitante para `/entrar?volta=/adicionar`). Título "Adicionar receita"; a câmera entra na Fase 4 (deixar o lugar do botão "Fotografar página" desabilitado com "Em breve").
  - `/receitas/[slug]/editar`: 404 se a receita não for aprovada **e** do usuário atual (Review Focus 2). Formulário pré-preenchido.

- [ ] **Step 1: Testes unitários `tests/unit/envio.test.ts`** (devem falhar): schema aceita receita mínima válida; recusa sem ingredientes ("Adicione pelo menos um ingrediente."); descarta passos vazios e recusa se sobrar zero; `quantidade` "1,5" vira 1.5; `lerFormReceita` monta as listas paralelas na ordem; `paraPayload` produz `ingredientes[0].ingrediente_id` e `revisao_de` só quando informado.
- [ ] **Step 2: Rodar** `npm test -- envio`. Esperado: FAIL (módulo não existe).
- [ ] **Step 3: Implementar** `envio.ts`; rodar de novo. Esperado: PASS.
- [ ] **Step 4: Testes e2e `tests/e2e/adicionar.spec.ts`** (devem falhar):
  - visitante em `/adicionar` vai para `/entrar?volta=%2Fadicionar`;
  - usuário completo preenche título "Cuscuz de teste e2e", país Brasil, salgado, prato principal, ingredientes "flocos de milho" e "ovo" (via seletor), 2 passos, envia → `/perfil?enviada=1` com "Receita enviada para revisão"; a receita **não** aparece em `/explorar?q=Cuscuz de teste` para visitante;
  - erro de validação mantém o que foi digitado e mostra a mensagem ao lado do campo;
  - autor de uma receita aprovada (criada pelo helper com service role) clica "Editar receita", muda o título, envia → página pública ainda mostra o título antigo e, para o autor, o aviso "Sua edição está aguardando revisão";
  - outro usuário em `/receitas/<slug>/editar` → 404 (Review Focus 2);
  - usuário bloqueado envia → "Sua conta está bloqueada para envios. Fale com a moderação.".
- [ ] **Step 5: Rodar** `npm run test:e2e -- adicionar`. Esperado: FAIL.
- [ ] **Step 6: Implementar** o formulário (linhas de ingrediente com "＋ Ingrediente"/"Remover", passos numerados com "＋ Passo", ordem preservada; `useActionState`), as páginas e as actions, portando os estilos de formulário do esboço para `formularios.css` (só tokens).
- [ ] **Step 7: Rodar** `npm run test:e2e -- adicionar` e `npm test`. Esperado: PASS.
- [ ] **Step 8: Commit** `feat: adicionar receita e editar receita aprovada (revisão pendente)`.

---

### Task 3: Fotos "Eu fiz!"

**Files:** Create `src/lib/imagens/reduzir.ts`, `src/lib/imagens/validar.ts`, `src/components/receitas/EnviarFoto.tsx`, `src/components/receitas/GaleriaFotos.tsx`, `src/app/receitas/[slug]/fotos/actions.ts`. Modify `src/app/receitas/[slug]/page.tsx` (seção "Fotos de quem fez" com galeria + botão "Eu fiz! Enviar foto"), `src/app/page.tsx` (a seção "Fotos de quem fez" mostra as 8 fotos aprovadas mais recentes; vazia → texto atual), `src/lib/receitas/consultas.ts` (`fotosDaReceita(id)`, `fotosRecentes(n)`), `next.config.ts` (`images.remotePatterns` para `<SUPABASE_URL>/storage/v1/object/public/fotos/**`). Test `tests/unit/imagens.test.ts`, `tests/e2e/fotos.spec.ts`.

**Interfaces:**
- Produces:
  - `validarArquivoImagem(tipo: string, tamanho: number): string | null` — mensagem de erro ou `null`. Limites da Global Constraints.
  - `dimensoesReduzidas(l: number, a: number, max = 1600): { l: number; a: number }` (puro, testável) e `reduzirImagem(f: File): Promise<Blob>` (canvas; usa `dimensoesReduzidas`).
  - `enviarFoto(receitaId: number, form: FormData): Promise<{ erro?: string }>` — sobe para `envios/<uid>/<uuid>.jpg` com o cliente do usuário (a política do bucket valida a pasta) e insere `fotos_pratos` pendente com `imagem = 'envios/<caminho>'`, legenda ≤140.
  - A galeria usa `next/image` com a URL pública de `fotos`. O dono vê a própria foto pendente com o selo "Aguardando revisão" (URL assinada de 10 min).

- [ ] **Step 1: Testes unitários** (devem falhar): `validarArquivoImagem('image/gif', 10)` → mensagem; 6 MB → "A foto pode ter até 5 MB."; jpeg 1 MB → `null`; `dimensoesReduzidas(4000, 3000)` → `{l:1600, a:1200}`; `dimensoesReduzidas(800, 600)` → igual.
- [ ] **Step 2: Rodar** `npm test -- imagens`. Esperado: FAIL. **Step 3:** implementar; PASS.
- [ ] **Step 4: Testes e2e `tests/e2e/fotos.spec.ts`** (devem falhar): visitante clica "Eu fiz!" → vai para entrar; usuário envia um JPEG 64×64 gerado no próprio teste (buffer fixo em `tests/e2e/apoio/imagem.ts`) com legenda → "Foto enviada! Ela aparece aqui depois da revisão."; visitante não vê a foto na galeria; a URL pública equivalente em `fotos` dá 400/404 e a de `envios` sem sessão dá 400/404 (Review Focus 3).
- [ ] **Step 5: Implementar** e rodar `npm run test:e2e -- fotos`. Esperado: PASS.
- [ ] **Step 6: Commit** `feat: fotos "Eu fiz!" com envio privado e galeria`.

---

### Task 4: Meus envios no perfil

**Files:** Modify `src/app/perfil/page.tsx` (nova seção "Meus envios"), `src/lib/moderacao/consultas.ts` (`meusEnvios()`: receitas e fotos do usuário, com status, motivo e data). Test `tests/e2e/meus-envios.spec.ts`.

**Interfaces:** Produces a seção com abas "Receitas" e "Fotos"; cada item mostra título (link para a receita quando visível), selo de status (`Aguardando revisão`, `Aprovada`, `Recusada`) e, se recusada, "Motivo: …"; edições aparecem como "Edição de <título>". `?enviada=1` mostra o aviso "Receita enviada para revisão. Avisaremos aqui quando for aprovada.".

- [ ] **Step 1: e2e** (deve falhar): usuário com uma pendente, uma aprovada e uma recusada com motivo "Faltam as quantidades" (criadas via service role) vê os três selos e o motivo; outro usuário não vê esses itens.
- [ ] **Step 2: Implementar e rodar** `npm run test:e2e -- meus-envios`. Esperado: PASS.
- [ ] **Step 3: Commit** `feat: meus envios no perfil com status e motivo`.

---

### Task 5: Painel — fila de receitas, revisão, lote e junção

**Files:** Create `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/receitas/page.tsx`, `src/app/admin/receitas/[id]/page.tsx`, `src/app/admin/receitas/actions.ts`, `src/components/admin/ConfirmarLote.tsx`, `src/components/admin/MotivoRejeicao.tsx`, `src/styles/admin.css`. Modify `src/lib/moderacao/consultas.ts`. Test `tests/e2e/admin-receitas.spec.ts`.

**Interfaces:**
- Consumes: as funções da Task 1, incluindo `salvar_receita_moderacao`; `FormReceita` (Task 2) para "Editar" pelo moderador.
- Produces:
  - `/admin` (portão da Fase 1 já barra `usuario`): cartões com contagens "Receitas pendentes", "Edições pendentes", "Fotos pendentes", "Com campos incertos", e navegação Receitas · Fotos · Ingredientes · Usuários.
  - `/admin/receitas`: tabela com título, autor, origem, nº de campos incertos, tipo (nova/edição), data. Filtros por `?lote=` e `?ordem=incertezas|recentes` (padrão `incertezas`, "menos incertezas primeiro"). Botão "Aprovar todas sem campos incertos (N)" → diálogo `ConfirmarLote` ("Aprovar N receitas? Essa ação publica todas de uma vez.") → `aprovar_lote`; mensagem "N receitas aprovadas.".
  - `/admin/receitas/[id]`: a receita como ficará publicada; campos de `campos_incertos` com destaque `.incerto` (pulsando, sem animação com reduced-motion); para edição, a original ao lado com as diferenças marcadas; `imagem_original` (signed URL do bucket `scans`, que nasce na Fase 4 — se vazio, não mostra o bloco). Ações: Aprovar · Rejeitar (motivo obrigatório) · Editar · Ligar a um prato (select dos pratos ou "Criar prato novo" com nome) · Juntar com… (select das outras pendentes do mesmo autor/lote, e qualquer pendente por id). Depois de aprovar/rejeitar, volta para a fila com a mensagem.

- [ ] **Step 1: e2e `tests/e2e/admin-receitas.spec.ts`** (devem falhar): usuário comum em `/admin` → `/`; moderador vê a pendente "receita-pendente-exemplo" na fila; rejeita sem motivo → "Escreva o motivo"; rejeita com motivo → some da fila e o autor vê o motivo em Meus envios; aprova uma pendente → aparece em `/explorar` para visitante; aprova uma edição → página pública com o título novo; lote: cria 3 pendentes (1 incerta), o botão mostra "(2)", confirmar → "2 receitas aprovadas." e a incerta fica (Review Focus 4); ligar a "Pudins e flans" → aparece na página do prato; juntar duas pendentes → uma some e a outra tem os passos das duas.
- [ ] **Step 2: Implementar** e rodar `npm run test:e2e -- admin-receitas`. Esperado: PASS.
- [ ] **Step 3: Commit** `feat: painel de moderação de receitas (fila, revisão, lote, junção, prato)`.

---

### Task 6: Painel — fotos, ingredientes e usuários

**Files:** Create `src/app/admin/fotos/page.tsx`, `actions.ts`; `src/app/admin/ingredientes/page.tsx`, `actions.ts`; `src/app/admin/usuarios/page.tsx`, `actions.ts`. Test `tests/e2e/admin-gestao.spec.ts`.

**Interfaces:**
- `/admin/fotos`: grade das pendentes (URL assinada de `envios`), receita e autor; Aprovar → server action com a service role copia `envios/<caminho>` para `fotos/<receita_id>/<uuid>.jpg`, atualiza `fotos_pratos` (`imagem` = caminho em `fotos`, `status 'aprovada'`) e apaga o original de `envios`; se a receita não tiver `imagem`, a primeira foto aprovada vira a imagem da receita. Rejeitar com motivo apaga o arquivo de `envios`.
- `/admin/ingredientes`: busca por nome/sinônimo; editar sinônimos (lista separada por vírgulas), família (pai), básico e categoria; "Novo ingrediente"; "Mesclar em…" (escolhe o que fica; mostra quantas receitas usam cada um; confirmação) → `mesclar_ingredientes`. Escrita direta em `ingredientes` pela RLS de moderação; `nome` duplicado → "Já existe um ingrediente com esse nome.".
- `/admin/usuarios`: `listar_usuarios` com busca; colunas nome, e-mail, papel, envios, situação. Para admin: "Tornar moderador" / "Tornar usuário" / "Bloquear" / "Desbloquear" → `definir_usuario`; a própria linha sem ações. Para moderador: só leitura.

- [ ] **Step 1: e2e `tests/e2e/admin-gestao.spec.ts`** (devem falhar): moderador aprova uma foto → visitante a vê na galeria da receita e a imagem carrega de `/storage/v1/object/public/fotos/`; rejeitar foto some da fila; criar ingrediente "aipim de teste" e mesclá-lo em "mandioca" → a busca por "aipim de teste" no seletor mostra "aipim de teste → mandioca"; admin promove um usuário a moderador → ele passa a ver "Moderação" no topo; admin bloqueia → o usuário recebe a mensagem de bloqueio ao enviar receita; moderador em `/admin/usuarios` não vê botões de ação.
- [ ] **Step 2: Implementar** e rodar `npm run test:e2e -- admin-gestao`. Esperado: PASS.
- [ ] **Step 3: Commit** `feat: moderação de fotos, ingredientes e usuários`.

---

### Task 7: Verificação final da Fase 3

**Files:** Modify `tests/e2e/qualidade.spec.ts` (acrescentar `/adicionar` e `/admin/receitas` logados como moderador ao contraste dos 6 temas e à checagem de celular sem rolagem horizontal), `README.md` (seção "Moderação": como promover moderadores, buckets `envios`/`fotos`).

- [ ] **Step 1: Ampliar** `qualidade.spec.ts` e rodar `npm run test:e2e -- qualidade`. Esperado: PASS (corrigir tokens/estilos se o axe acusar).
- [ ] **Step 2: Suíte completa:** `npm run lint && npm run typecheck && npm test && npx supabase test db && npm run test:e2e`. Esperado: tudo verde.
- [ ] **Step 3: Commit** `test: verificação final da Fase 3 (contraste, celular)`.
