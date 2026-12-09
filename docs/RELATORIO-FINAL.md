# Relatório final: Livro de Receitas

Gerado em 2026-12-08 a partir dos registros de execução de cada fase. Lista **todas** as decisões que tomei sem perguntar ("Rulings", com o custo se estiverem erradas) e **todos** os pontos menores que ficaram para depois ("Minors adiados").

## Onde está cada coisa

- **Branches** (empilhadas, cada uma sai da anterior): `fase-1-fundacao` → `fase-2-receitas-e-busca` → `fase-3-envio-e-moderacao` → `fase-4-extracao-ia` → `fase-5-pwa-conta-deploy`. A `main` ainda está vazia; nada foi enviado ao GitHub.
- **Verificação final (Fase 5):** lint sem erros (8 avisos de `<img>` já existentes), typecheck ok, 176 testes unitários, 140 testes de banco (pgTAP), 111 testes ponta a ponta e `npm run build` ok. Depois da revisão final, os testes afetados pela correção passaram (17/17).

## O que depende de você

1. **Chaves e contas externas** (nada está ligado): Google OAuth, app da Meta (incluindo `META_APP_SECRET` e a URL de exclusão de dados), `ANTHROPIC_API_KEY` ou uma IA local, SMTP próprio e a publicação na Vercel + Supabase. O passo a passo está no README, em “Publicar (Vercel + Supabase)”.
2. **Textos legais:** revise `/termos`, `/privacidade` e `/exclusao-de-dados`, de preferência com um advogado.
3. **Depois de um `npx supabase db reset`:** rode `npm run admin:criar` de novo.
4. **Testes ponta a ponta com um `npm run dev` já aberto:** abra-o com `IA_SIMULADA=1` e `META_APP_SECRET=e2e-meta-segredo`, ou feche-o antes de rodar `npm run test:e2e`.
5. **Comparar Bonsai-27B e gemma-4-12B:** inicie o servidor do LM Studio com o modelo carregado. Aí eu rodo a extração numa página de exemplo com cada um.

## Fase 1 — Fundação

### Decisões (rulings)

- Setup: Ruling: trabalho na branch fase-1-fundacao no próprio checkout (sem worktree) — repo novo, sem commits e sem outro trabalho em andamento — custo se errado: baixo, branch isolada.
- Setup: Ruling: commit inicial só com docs na branch — repo não tinha commits; serve de BASE da revisão — custo: nenhum.
- Task 1: Ruling: proxy.ts em vez de middleware.ts — Next 16 renomeou a convenção (middleware deprecated) — custo: nenhum, mesmo comportamento.
- Task 1: Ruling: @types/node ^24 — vitest 5 exige >=22 — custo: nenhum.
- Task 2: Ruling: desliguei cacheComponents/partialPrefetching do template — app é quase todo dinâmico (sessão/cookies em todo layout) e o modo exigia Suspense em volta de cookies()/new Date() — custo: perde PPR; dá para religar depois.
- Task 2: Ruling: itens do menu de tema com role=menuitemradio (teste usa esse papel) em vez de button — acessibilidade correta para menu — custo: nenhum.
- Task 2: Ruling: escureci primary/muted claros de terracota/ervas/especiarias (ex.: B4532F→A84B29) — mirando WCAG AA, conferido na Task 8 — custo: tom levemente diferente do esboço.
- Task 3: Ruling: Supabase CLI 3 usa supabase/config.jsonc (não config.toml) — mesma configuração, outro formato — custo: nenhum.
- Task 3: Ruling: marcar_senha_trocada liga a flag de transação app.trocando_senha para passar pelo trigger proteger_profiles — senão a própria função seria barrada — custo: baixo, flag local à transação.
- Task 3: Ruling: RED do pgTAP provado depois (derrubando o trigger: 3/11 falham) porque as migrações já tinham sido aplicadas no supabase start — custo: nenhum.
- Task 3: Ruling: senha provisória local do admin definida em ADMIN_SENHA_INICIAL (Supabase exige mínimo 6; 'admin' tem 5) — custo: usuário avisado no fim.
- Task 4: Ruling: ROTAS_PUBLICAS inclui /receitas, /pratos, /explorar (conteúdo aprovado é público pelo design) e usuário completo em /completar-perfil volta para / — custo: baixo.
- Task 4: Ruling: helper exigirEstado ficou em src/lib/exigir-estado.ts (server-only) e lerEstadoUsuario em src/lib/estado-usuario.ts, para portoes.ts seguir puro e testável — custo: nenhum.
- Task 4: Ruling: e2e de portões escrito depois do proxy (unitários de destinoPortao foram RED→GREEN) — custo: baixo.
- Task 5: Ruling: recuperação de senha volta por /auth/callback?tipo=recuperacao e grava cookie httpOnly lr-recuperacao (15 min) para /trocar-senha dispensar a senha atual — plano exigia senha atual, impossível na recuperação — custo: baixo.
- Task 5: Ruling: placeholders de OAuth no .env da raiz (ignorado pelo git) para o Supabase subir com Google/Facebook habilitados — custo: login social só funciona com credenciais reais (README).
- Task 6: Ruling: estados/cidades servidos por /api/locais (country-state-city no servidor, cache 1 dia) em vez de no bundle do cliente — pacote tem vários MB — custo: uma requisição a mais. /api/locais liberado nos portões (unit RED→GREEN).
- Task 6: Ruling: nome/sobrenome pré-preenchidos do login social (user_metadata.full_name) — custo: nenhum.
- Task 7: Ruling: senha inicial do admin definida em ADMIN_SENHA_INICIAL (em .env.local, fora do git) — Supabase exige ≥6 caracteres, "admin" é recusada — custo: o usuário precisa saber a senha (avisado no fim); troca obrigatória no primeiro acesso.
- Task 7: Ruling: admin:criar idempotente não redefine senha/troca de conta existente, só garante papel admin — evita desfazer senha já trocada — custo: para resetar a senha é preciso usar recuperação por e-mail.
- Task 7: Ruling: entrarComEmail aplica destinoPortao após o login — redirect de server action não passa pelo proxy — custo: uma consulta a mais no login.
- Task 7: Ruling: Playwright com workers=1 — um único next dev + banco local compartilhado travava com paralelismo — custo: e2e mais lento (~40 s).
- Task 7: Ruling: corrigidos 5 erros de lint antigos (SeletorLocal com estado derivado por chave, ProvedorTema com useSyncExternalStore) — lint estava fora das execuções anteriores — custo: nenhum.
- Task 8: Ruling: contraste corrigido dando fundo sólido ao rodapé (sem mudar tokens) — o axe mediu o texto discreto sobre fundo transparente/textura — custo: nenhum visual relevante.
- Task 8: Ruling: testes de movimento reduzido e celular passaram de primeira (verificam comportamento que já existia, não código novo) — custo: nenhum.
- Task 8: Ruling: ids dos temas no teste são terracota/ervas/especiarias (o "Açafrão & Páprica" do design tem id especiarias) — custo: nenhum.
- Final: Ruling: amr "otp" também libera trocar a senha sem a atual por 15 min (o GoTrue registra a recuperação como otp; a confirmação de cadastro pode gerar o mesmo) — abrir o link prova controle da caixa de entrada, mesmo poder de pedir recuperação — custo se errado: quem acabou de confirmar o cadastro pode trocar a senha sem digitar a atual por 15 min.
- Final: Ruling: fuso de referência America/Sao_Paulo para a idade mínima de todos os usuários — o app é em pt-BR e o resultado precisa ser o mesmo no app e no banco — custo se errado: usuário de outro fuso pode ganhar/perder até 1 dia na fronteira dos 13 anos.
- Final: Ruling: a premissa da Task 7 ("redirect de server action não passa pelo proxy") estava errada nesta versão do Next (o redirect é buscado internamente e passa pelo proxy); o portão aplicado em entrarComEmail fica como defesa em profundidade — custo: uma consulta a mais no login.
- Final: Ruling: moderadores enxergam todos os perfis (data de nascimento, cidade) — a gestão de usuários do painel precisa; revisar quando a Fase 3 definir a tela — custo se errado: exposição de dados pessoais a moderadores.
- Final: Ruling: demais itens "Declined to judge" do revisor (criar-admin sem resetar senha, senha provisória local, cacheComponents desligado, e-mail do dono no script, ligação de contas pelo GoTrue, aceite vazio no OAuth até completar o perfil) ficam como estão — já cobertos por rulings anteriores ou pelo plano.

### Minors adiados

- perfis aceitam qualquer tamanho/coluna via PostgREST (faltam CHECKs e grants por coluna).
- minimum_password_length 6 no Supabase vs. 8 no app.
- SeletorLocal desabilitado durante o carregamento não envia o campo; estado/cidade não são validados contra o catálogo no servidor.
- criar-admin lê só a primeira página de usuários (1000).
- getUser/perfil lidos até 3 vezes por requisição (proxy, layout, página) — usar React cache().
- salvarPreferenciasTema sem portão e sem retorno de erro.
- faltam testes de server action com perfil incompleto e do caminho real do admin semeado (troca → completar perfil).

## Fase 2 — Receitas e busca

### Decisões (rulings)

- Task 1: Ruling: migrações renumeradas para 0004/0005 (a 0003 virou correções da revisão da Fase 1) — custo: nenhum.
- Task 1: Ruling: Fase 2 em branch própria (fase-2-receitas-e-busca) a partir da fase-1, sem merge até o usuário decidir — custo: nenhum.
- Task 1: Ruling: plano da Fase 2 executado sem esperar revisão do usuário — ele pediu execução automática até o fim — custo: o usuário revisa tudo ao final.
- Task 1: Ruling: slug gerado por gatilho com a coluna de origem passada como argumento (nome/titulo) e gerar_slug security definer para enxergar linhas escondidas pela RLS — custo: nenhum.
- Task 1: Ruling: 6 pratos, 25 receitas aprovadas + 1 pendente, 153 ingredientes; adicionado "tortilha" (huevos rancheros) — custo: nenhum.
- Task 2: Ruling: busca por nome usa 'contém sem acento' OU word_similarity ≥ 0,5 (título, nome original e prato) em vez do operador % — acha "paella" em "Paella valenciana" e tolera erro de digitação — custo: resultados um pouco mais amplos.
- Task 3: Ruling: fundos das "fotos" (.f1–.f6) feitos com color-mix dos tokens em vez dos hex do esboço — Global Constraint "só tokens" — custo: tons diferentes do esboço, mas coerentes com cada tema.
- Task 3: Ruling: <img> simples para imagens de receita/foto (aviso de lint) até a Fase 3 configurar o Storage e next/image — custo: sem otimização automática de imagem por enquanto.
- Task 3: Ruling: teste do moderador usa getByText exato — o título da receita pendente de exemplo também contém "aguardando revisão" — custo: nenhum.
- Task 4: Ruling: e2e "frango + arroz" verifica a ordem decrescente de porcentagem em vez de "Galinhada 100%" — as receitas de exemplo têm cebola, alho etc., então ninguém chega a 100% só com frango e arroz — custo: nenhum.
- Task 4: Ruling: terceira opção "Qualquer" (faltando=10) no segmentado e link "Mostrar receitas que pedem mais ingredientes" no estado vazio — com 1 ingrediente, "faltando até 2" quase nunca acha nada — custo: um controle a mais no painel.
- Task 4: Ruling: o painel navega sozinho a cada mudança quando há JS (URL limpa), e funciona como GET comum sem JS — custo: nenhum.
- Task 5: Ruling: mapa é uma região (role region "Mapa das variações") e não role=img — role=img esconderia os links dos pinos de leitores de tela — custo: nenhum.
- Task 5: Ruling: pinos compactos (só a bandeira; nome no aria-label e no title) e regra de colisão por proximidade (desce 5% até ficar livre) em vez do deslocamento de 1,2% só para o mesmo país — rótulos com o nome se sobrepunham no mapa — custo: o nome aparece só ao passar o mouse/focar e na lista abaixo. No Windows as bandeiras aparecem como as letras do país (sem fonte de emoji de bandeira).
- Task 5: Ruling: contorno do mundo desenhado com os pontos (centroides) de todos os países do country-state-city, sem arquivo de mapa externo — custo: mapa estilizado, não geográfico preciso.
- Task 6: Ruling: manchas do hero num fundo próprio recortado (.hero-fundo) e o hero sem overflow:hidden — senão a lista de sugestões ficava cortada — custo: nenhum.
- Task 6: Ruling: .revela só é aplicado por JS a elementos abaixo da dobra (AtivarRevela) — sem JS ou com movimento reduzido tudo fica visível — custo: nenhum.
- Task 6: Ruling: teste de contraste rola a página antes de medir (como um leitor) — media no meio da transição de aparecer ao rolar — custo: teste um pouco mais lento.
- Task 7: Ruling: buscar_receitas com plano genérico (language sql) levou ~44 s com 5.000 receitas; o corpo inline levava 60 ms — virou plpgsql com return query execute ... using (plano sob medida a cada chamada), 55/52/143 ms — custo se errado: ~0,1 ms de planejamento por chamada e SQL em string (sem checagem na criação; coberto pelos 17 testes pgTAP)
- Final: Ruling: sem filtro de região (só continente e país) — as regiões só existem para o Brasil até a Fase 4 trazer mais; um filtro com 5 opções de um país confundiria — custo se errado: acrescentar um select quando houver regiões
- Final: Ruling: foto pode ser inserida para receita não visível (FK ignora RLS) — o envio de fotos é da Fase 3, que passa a checar a receita aprovada — custo se errado: foto órfã pendente, nunca pública
- Final: Ruling: seletor de ingredientes não adiciona sem JavaScript — autocompletar exige JS; os demais filtros funcionam por GET — custo se errado: quem navega sem JS não busca por ingrediente

### Minors adiados

- rgba() em sombras e regra morta com #fff em receitas.css (usar --shadow)
- insert de receita pelo autor aceita slug/origem/lote/imagem arbitrários (Fase 3 passa a inserir por enviar_receita)
- leitura pública expõe autor_id, aprovado_por, imagem_original, campos_incertos
- gerar_slug (definer) revela por sufixo que existe receita oculta com o mesmo slug

## Fase 3 — Envio e moderação

### Decisões (rulings)

- Task 1: Ruling: enviar_receita/salvar_receita_moderacao não aceitam `imagem` vinda do usuário — a imagem da receita só nasce da aprovação de foto (Task 6) ou da IA (Fase 4); evita URL arbitrária (minor da revisão da Fase 2) — custo se errado: formulário sem foto direta da receita
- Task 1: Ruling: plano dizia 40 testes; o arquivo tem 39 (a checagem de "autor não altera aprovada" ficou coberta pela política, não por teste próprio) — plan(39) — custo se errado: um caso a menos
- Task 1: Ruling: acervo.test.sql — o update do autor tentando aprovar agora dá 42501 (nova política "autor corrige a própria pendente") em vez de não fazer nada; virou throws_ok — custo se errado: nenhum, o resultado (não aprova) é o mesmo
- Task 1: Ruling: fotos_pratos só aceita foto de receita aprovada (resolve o "declined to judge" da Fase 2)
- Task 2: Ruling: o formulário envia por transição (onSubmit + startTransition) em vez de <form action> — o React 19 limpa campos não controlados depois de uma action, e o plano exige manter o que foi digitado no erro — custo se errado: sem envio progressivo sem JS (o formulário depende de JS de qualquer forma pelo seletor)
- Task 2: Ruling: linhas de ingrediente vêm do SeletorIngredientes com mostrarChips=false (nova prop); o seletor acompanha a lista do pai pelas iniciais — custo se errado: nenhum para a busca (padrão true)
- Task 2: Ruling: e2e escolhe tipo clicando no label (o radio do .seg é visualmente oculto) e usa exact nos rótulos "Passo N" (o botão "Remover passo N" também casa)
- Task 3: Ruling: a foto sobe do navegador direto para envios/<uid>/<uuid>.jpg (cliente do usuário; a política do bucket garante pasta, 5 MB e tipo) e a action registrarFoto só grava a linha pendente — evita o limite de 1 MB do corpo das Server Actions — custo se errado: arquivo órfão se a action falhar depois do upload (a action remove o arquivo nos erros que detecta)
- Task 3: Ruling: as fotos do Storage seguem com <img> em vez de next/image — o otimizador do Next recusa o host local 127.0.0.1 (exigiria dangerouslyAllowLocalIP) e as fotos já chegam reduzidas a 1600 px — custo se errado: sem srcset/AVIF automáticos; revisitar no deploy (Fase 5)
- Task 3: Ruling: fotos_pratos.imagem guarda "bucket/caminho" (envios/… pendente, fotos/… aprovada); urlPublica() só monta URL para "fotos/" — custo se errado: nenhum dado legado (Fase 2 não tinha fotos)
- Task 5: Ruling: mensagens do painel vêm por código na URL (?ok=aprovada, ?ok=lote&n=2…) mapeadas no servidor — nenhum texto livre da URL vai para a página — custo se errado: nenhum
- Task 5: Ruling: "Juntar com…" é um campo com o número da outra receita (o número aparece no topo de cada revisão), sem lista de sugestões — custo se errado: o moderador copia o número à mão
- Task 5: Ruling: e2e filtra role=status pelo texto (o indicador do Next em dev também é role=status)
- Task 6: Ruling: aprovar foto confere eh_moderador() pelo cliente do usuário antes de usar a service role para copiar envios → fotos e apagar o original — custo se errado: nenhum (a escrita na tabela continua pela RLS de moderação)
- Task 6: Ruling: edição de ingrediente numa página própria (/admin/ingredientes/[id]) com "Família (pai)" e "Mesclar em" por nome (datalist), checando ciclo de família no servidor — custo se errado: digitar o nome exato
- Task 7: Ruling: e2e passou a limpar os próprios dados (globalSetup apaga receitas com fonte 'e2e' e afins) e o helper usa "gergelim" como ingrediente padrão — receitas de teste acumuladas tiravam a Galinhada da 1ª página da busca frango+arroz — custo se errado: dados criados à mão com fonte 'e2e' seriam apagados
- Task 7: Ruling: storage.test.sql conta só os objetos do próprio teste (o bucket local acumula envios dos e2e)
- Task 7: Ruling: contraste logado grava tema/aparência no perfil do usuário de teste (logado, o perfil prevalece sobre o navegador, como manda a spec 8.7)
- Final: Ruling: fixes go into a new migration 20261207000007_correcoes_moderacao.sql instead of editing 000006 — keeps the reviewed migration intact; Phase 4's migration becomes 000008 — cost if wrong: one extra migration file.
- Final: Ruling: the acervo test "autor não aprova a própria pendente" became lives_ok + the following status check — with no author update policy the update is a silent no-op instead of a 42501 — cost if wrong: none, the status assertion still proves it.
- Final: Ruling: reviewer "declined to judge" items stand — unsigned .bind args are re-checked by the DB; moderators seeing user e-mails is per plan; <img> kept (Task 3 ruling); e2e cleanup is test tooling; contrast re-verified in the final suite run below — cost if wrong: low.

### Minors adiados

- aprovarFoto update has no status='pendente' guard — re-graded from Important: a concurrent double approval only leaves an orphan copy in fotos; the visible result is identical (no user-facing effect).
- ligar_prato accepts pending/nonexistent pratos.
- moderator edit drops prato_id outside the approved select and texto_original of ingredients (Phase 4 gravar_ingredientes rewrite will keep texto_original).
- juntar_receitas discards the other recipe's descricao/dicas/fonte and duplicate-ingredient quantities.
- enviar_receita has no DB-side size limits for direct RPC calls.
- FormReceita ingredient/step errors lack per-input aria-invalid.

## Fase 4 — Extração por IA

### Decisões (rulings)

- Task 1: Ruling: migration sets every existing receitas.lote_id to null before the new FK — until now lote_id was a loose number (only e2e/test data used it) — cost if wrong: test-only batch numbers lost. e2e helper creates the lotes row; cleanup deletes livro='e2e' lotes; older pgTAP files insert their lote row.
- Task 2: Ruling: estimarTokensImagem(3136, 2000) = 1600, not the plan's 1046 — the plan's arithmetic was wrong (1568×1000/750 ≈ 2091) and the API caps an image at ~1600 tokens; the function now caps at 1600 — cost if wrong: --simular estimate off by a few %.
- Task 2: Ruling: cliente.ts does not import "server-only" — the CLI importer (tsx, plain Node) imports it and server-only throws outside the react-server condition; the env vars it reads have no NEXT_PUBLIC_ prefix, so Next never inlines them in client bundles — cost if wrong: none for secrets.
- Task 2: Ruling: ia-*.test.ts run with `@vitest-environment node` — the SDK refuses to construct a client under jsdom ("browser-like environment") — cost if wrong: none.
- Task 2: Ruling: tipos.ts added (ProvedorIA, Pagina, Uso, RespostaProvedor) so providers and extrair share types without import cycles — cost if wrong: none.
- Task 3: Ruling: no unit test for HEIC conversion — producing a HEIC fixture needs an encoder the project doesn't have; heic-convert is a thin call — cost if wrong: a HEIC regression shows only at import time, as a per-page error.
- Task 3: Ruling: PDF pages rendered with pdfjs-dist (legacy build) + @napi-rs/canvas at 150 dpi; verified in Node 24 by the 2-page PDF test — no pdf-to-img fallback needed.
- Task 4: Ruling: opções ganham `paralelo?` (opcional) e `sinal?: AbortSignal`, Relatorio ganha `provedor` e `interrompido` — o brief pede padrão do provedor, cabeçalho com a IA e Ctrl+C com parcial — custo se errado: só assinatura.
- Task 4: Ruling: caminhos gravados como "scans/<pasta>/<hash>.jpg" e "scans/recortes/<hash>-<n>.jpg" (o 1º segmento é o bucket; a chave no bucket não tem "scans/"); <pasta> = nome do livro sem acento/espaço (o Storage recusa chaves com esses caracteres) — Task 6 deve separar bucket/chave assim — custo se errado: links quebrados no painel.
- Task 4: Ruling: a foto recortada de uma receita juntada vem da extração da página de origem (a caixa da continuação pode se referir a qualquer imagem) — custo se errado: sem foto sugerida em receitas de várias páginas.
- Task 4: Ruling: continuação incremental (origem+1, depois origem+2 se ainda continua), não as 3 de uma vez — economiza tokens — custo se errado: 1 chamada extra em receitas de 3 páginas.
- Task 4: Ruling: páginas duplicadas dentro da mesma execução são puladas (senão o índice único de hash concluído derrubaria a 2ª) — custo se errado: nenhum.
- Task 4: Ruling: a fumaça revelou corrida no slug (gerar_slug sem trava; inserts paralelos com o mesmo título colidiam); corrigido em 000008 com pg_advisory_xact_lock(hashtext(tabela:base)) + pgTAP (plan 29) — afeta também envios simultâneos de usuários — custo se errado: serialização breve de inserts com o mesmo título.
- Task 4: Ruling: .gitignore passa a ignorar receitas-escaneadas/* (exceto LEIA-ME) — livros escaneados não devem ir ao repositório — custo se errado: nenhum.
- Task 5: Ruling: FormReceita troca `mostrarCamera` por `uidCamera` (o componente precisa do uid para subir em envios/<uid>/) e vira um invólucro com estado + CorpoForm remontado por key — custo se errado: nenhum além da assinatura.
- Task 5: Ruling: `paraValoresDoFormulario(receita, casados: CasadoComNome[])` — casados levam o nome canônico (o formulário mostra o nome do cadastro); ingrediente repetido entra uma vez; números fora dos limites do formulário ficam vazios e viram incertos; textos cortados aos máximos do schema — custo se errado: perder uma linha duplicada.
- Task 5: Ruling: limite diário = janela móvel de 24 h (não "dia do calendário"), evita depender de fuso — custo se errado: o usuário espera até 24 h em vez de até a meia-noite.
- Task 5: Ruling: receitaSchema aceita zero ingredientes do cadastro quando há sugeridos ("Adicione pelo menos um ingrediente." passa a ser regra do objeto, path ingredientes) — sem isso, uma receita fotografada só com ingredientes novos não poderia ser enviada — custo se errado: nenhum (a moderação resolve as sugestões antes de aprovar).
- Task 5: Ruling: e2e espera campos_incertos ["ingredientes","porcoes"], não só os da simulação — filtrar_incertos (Task 1) acrescenta "ingredientes" quando há sugestão; o brief não previu — custo se errado: nenhum.
- Task 5: Ruling: a foto da página fica em envios/<uid>/scan-*.jpg mesmo se a pessoa desistir de enviar (bucket privado, só dono e moderação leem); limpeza de órfãos fica para a Fase 5/exclusão de conta — custo se errado: armazenamento ocioso.
- Task 5: Ruling: next.config ganhou serverExternalPackages (sharp, pdfjs-dist, @napi-rs/canvas, heic-convert), como previsto na Task 3 — custo se errado: nenhum.
- Task 6: Ruling: importacoes ganhou custo_usd (em 000008) e o repositório recebe o custo em concluir/falhar — o painel precisa do custo e só tokens não dizem qual preço (IA local custa 0) — custo se errado: assinatura do repositório (Task 4) mudou.
- Task 6: Ruling: receitas.imagem da foto recortada guarda a URL pública (mesma convenção de aprovarFoto; as páginas usam o valor direto em <img src>), não "fotos/receitas/<id>.jpg" como o brief dizia — custo se errado: nenhum.
- Task 6: Ruling: carregarReceita ignorava `ingrediente!.id` nulo → quebrava (TypeError) em receitas com ingrediente só sugerido; agora essas linhas ficam fora de `ingredientes` e a moderação as vê em "Ingredientes sugeridos pela IA" — custo se errado: o autor não vê os sugeridos na prévia da própria pendente.
- Task 6: Ruling: "PDF" no detalhe não precisa de tratamento: o importador já grava cada página como JPEG — custo se errado: nenhum.
- Task 6: Ruling: pgTAP "moderador lê scans" passou a contar só o próprio objeto (contava o bucket inteiro e quebrava com resíduos de e2e/fumaça); limpeza do e2e apaga recortes "e2e-*" e o livro bloqueado "e2e" — custo se errado: nenhum.
- Final: Ruling: o gatilho só apaga tentativas anteriores com status 'erro' (não 'processando'), para não quebrar duas execuções simultâneas da mesma página que o índice único arbitra; 'processando' superada é escondida no painel — custo se errado: linha 'processando' velha visível se não houver nova tentativa.
- Final: Ruling: itens 'Declined to judge' do revisor (preço/modelo, beta de fallback, modelo sem visão, qualidade do prompt, timeout serverless, scan apagado pelo dono, órfãos da câmera, janela de 24 h, contraste) ficam como estão — dependem de comportamento externo ou já têm ruling/teste — custo se errado: baixo.

### Minors adiados

- M-2 erro de banco em criarLote/iniciar aborta o lote sem relatório parcial
- M-4 fallback json_object da IA local esconde o erro original; 422/500 não tentam o fallback
- M-5 resolver a última sugestão tira "ingredientes" dos incertos mesmo se a IA marcou por outro motivo
- M-6 moderação não salva edição de receita só com ingredientes sugeridos até resolver as sugestões
- M-7 "Não importar" só para livros já importados (sem campo para digitar o nome antes)
- M-8 câmera sobe a foto antes de saber se há IA configurada; sugeridos não removíveis no formulário
- M-9 juntar receitas perde a foto sugerida/scan da receita apagada
- M-10 --paralelo aceita até 16 (plano dizia 8)
- M-11 seletor "Ligar a" repete a lista inteira de ingredientes por sugestão

## Fase 5 — PWA, conta e publicação

### Decisões (rulings)

- Ruling: o plano da Fase 5 entrou no commit 7bcb78b (fase-4) por um git add -A — custo: nenhum.
- Task 1: Ruling: ícones PNG usam as cores literais do tema Terracota (imagem não lê tokens CSS); favicon.ico padrão do Next removido em favor de icon.png — custo se errado: nenhum.
- Task 2: Ruling: EMOJI_CATEGORIA removido (sem usos); prato sem categoria usa ilustração de prato_principal — custo se errado: trivial
- Task 3: Ruling: excluirConta recebe { repo: RepositorioConta, log } (adaptador repositorioConta(db) em src/lib/conta/supabase.ts) em vez de { db } — testável com falso, mesmo padrão da importação — custo se errado: nenhum funcional
- Task 3: Ruling: nova coluna receitas.autor_removido (migração 000009) — acervo semeado também tem autor_id null, então "autor removido" precisa de marca própria — custo se errado: uma coluna a mais
- Task 3: Ruling: /perfil/excluir entra em ROTAS_SEMPRE_LIVRES — excluir a conta é direito (LGPD) e não deve esperar completar perfil — custo se errado: usuário com perfil incompleto alcança uma página a mais
- Task 3: Ruling: aprovadas do usuário perdem imagem_original (scan privado em envios/ apagado) e a capa (receitas.imagem) que vinha de foto dele é limpa — evita link quebrado na página pública — custo se errado: receita perde a capa
- Task 3: Ruling: fila do painel mantém o rótulo "Importação" para autor_id null — pendentes de quem saiu são apagadas, então nunca aparecem na fila; o detalhe usa "autor removido" via autor_removido — custo se errado: rótulo impreciso numa corrida rara
- Task 4: Ruling: pedidos ficam em public.pedidos_exclusao (só service role) e a página só confirma códigos existentes — o plano ecoava ?codigo= sem checar, o que deixaria qualquer um forjar "seus dados foram apagados" — custo se errado: uma tabela a mais
- Task 4: Ruling: usuário achado por RPC usuario_por_identidade (security definer, execute só para service_role) — PostgREST não expõe auth.identities — custo se errado: nenhum
- Task 4: Ruling: sem conta ligada ao user_id, o callback ainda responde 200 com código (status sem_dados) — a Meta exige URL+código; repetir pedido de quem já saiu não deve falhar — custo se errado: nenhum
- Task 4: Ruling: META_APP_SECRET de teste no webServer do Playwright; o teste do callback se pula (skip) se um dev server já aberto não tiver o segredo — custo se errado: teste não roda nesse cenário (documentado no README)
- Task 5: Ruling: maxDuration = 120 na página /adicionar (server action da câmera) e NEXT_PUBLIC_SITE_URL no .env.example — necessários para a Vercel; não estavam no plano — custo se errado: nenhum
- Final: Ruling: declinados pelo revisor — legibilidade nos 6 temas coberta pelo teste de contraste (qualidade 24/24) e pela inspeção visual; maxDuration 120 depende do plano da Vercel (documentado); bloqueado que exclui e recadastra o mesmo e-mail escapa do bloqueio (política de produto, spec não fala) — custo se errado: reabrir em fase futura

### Minors adiados

- exclusão interrompida deixa usuário vivo marcado "autor removido"/bloqueado até repetir (mensagem agora pede para repetir)
- se gravar pedidos_exclusao falhar, a Meta recebe código que a página diz não existir
- issued_at do signed_request não é checado (replay de pedido antigo do mesmo usuário)
- capa da receita é limpa mesmo havendo outras fotos aprovadas (não promove a próxima)
- e2e não cobre o caminho do callback da Meta que acha e apaga um usuário real
- admin ligado ao Facebook faria o callback responder 500 em toda tentativa
- classe CSS "ilustracao" sem regra (inofensivo)

## Corrigidos depois da entrega (08/12/2026)

- Fotos reais do Wikimedia Commons em 24 das 25 receitas do acervo, com crédito na página (`npm run fotos:commons`).
- IA local lê a resposta em stream: não cai mais no limite de 300 s do fetch do Node com mensagem de "servidor desligado"; tempo esgotado tem mensagem própria.
- Moderador bloqueado perde os poderes de moderação (banco e menus).
- Quem já entrou é levado ao início ao abrir /entrar ou /cadastro (e o login com volta=/entrar também).
- "Mais receitas" acrescenta resultados (até 96 na tela); página além do fim volta para a primeira.
- % e _ na busca por nome são literais.
- Mensagens do painel ignoram chaves herdadas (?ok=__proto__).
- Ids dos títulos de continente na página do prato são únicos.
- ?ing= com id desconhecido: não se reproduz (a busca já ignora o id), nada a corrigir.
