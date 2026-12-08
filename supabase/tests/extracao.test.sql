begin;
select plan(33);

-- e1 comum · e2 moderador · e3 admin · e4 outro comum
insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'e1@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'e2@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e3', 'e3@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e4', 'e4@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000e2';
update public.profiles set papel = 'admin' where user_id = '00000000-0000-0000-0000-0000000000e3';

create temp table t (k text primary key, v int);
grant all on t to authenticated, service_role;
create function pg_temp.v(chave text) returns int language sql as $$ select v from t where k = chave $$;
create function pg_temp.receitas_json(sufixo text) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('titulo', 'Moqueca ' || sufixo, 'pais_codigo', 'BR', 'tipo', 'salgado', 'categoria', 'prato_principal',
      'passos', jsonb_build_array('Refogue.', 'Cozinhe.'), 'fonte', 'Cozinha Baiana, p. 12',
      'imagem_original', 'scans/cozinha-baiana/abc.jpg', 'imagem_sugerida', 'scans/recortes/abc-1.jpg',
      'campos_incertos', jsonb_build_array('porcoes', 'inventado'),
      'ingredientes', jsonb_build_array(
        jsonb_build_object('ingrediente_id', (select id from public.ingredientes where nome = 'arroz'), 'quantidade', 2,
          'unidade', 'xícaras', 'texto_original', '2 xícaras de arroz'),
        jsonb_build_object('nome_sugerido', 'azeite de dendê', 'quantidade', 3, 'unidade', 'colheres',
          'texto_original', '3 colheres de azeite de dendê'))),
    jsonb_build_object('titulo', 'Cocada ' || sufixo, 'tipo', 'doce', 'categoria', 'sobremesa',
      'passos', jsonb_build_array('Misture.'), 'fonte', 'Cozinha Baiana, p. 12',
      'ingredientes', jsonb_build_array(
        jsonb_build_object('ingrediente_id', (select id from public.ingredientes where nome = 'ovo')))))
$$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

insert into public.lotes (livro) values ('cozinha-baiana');
insert into t select 'lote', id from public.lotes where livro = 'cozinha-baiana';
insert into public.importacoes (lote_id, arquivo, pagina, hash, status) values
  (pg_temp.v('lote'), 'cozinha-baiana/p12.jpg', 1, 'hash-a', 'processando'),
  (pg_temp.v('lote'), 'cozinha-baiana/p12-copia.jpg', 1, 'hash-a', 'processando'),
  (pg_temp.v('lote'), 'cozinha-baiana/p13.jpg', 1, 'hash-b', 'processando');
insert into t select 'imp1', id from public.importacoes where arquivo = 'cozinha-baiana/p12.jpg';
insert into t select 'imp2', id from public.importacoes where arquivo = 'cozinha-baiana/p12-copia.jpg';
insert into t select 'imp3', id from public.importacoes where arquivo = 'cozinha-baiana/p13.jpg';
insert into storage.objects (bucket_id, name) values ('scans', 'cozinha-baiana/abc.jpg');

select is((select public::text from storage.buckets where id = 'scans'), 'false', 'bucket scans é privado');

-- ===== service_role (importador) =====
set local role service_role;
select is(public.gravar_importacao(pg_temp.v('imp1'), pg_temp.receitas_json('1')), 2, 'gravar_importacao cria as receitas da página');
reset role;
insert into t select 'moq', id from public.receitas where titulo = 'Moqueca 1';
select is((select status || '/' || origem || '/' || lote_id::text || '/' || fonte || '/' || imagem_sugerida
  from public.receitas where id = pg_temp.v('moq')),
  'pendente/livro/' || pg_temp.v('lote') || '/Cozinha Baiana, p. 12/scans/recortes/abc-1.jpg', 'receita importada pendente, do livro, com lote e fonte');
select is((select campos_incertos from public.receitas where id = pg_temp.v('moq')), '{ingredientes,porcoes}'::text[],
  'incertos filtrados pela lista e com ingredientes marcados quando há sugestão');
select is((select count(*) from public.receita_ingredientes where receita_id = pg_temp.v('moq') and nome_sugerido = 'azeite de dendê'
  and ingrediente_id is null and texto_original = '3 colheres de azeite de dendê')::int, 1, 'ingrediente sem cadastro vira sugestão');
select is((select status || '/' || receitas_geradas from public.importacoes where id = pg_temp.v('imp1')), 'concluida/2',
  'importação marcada como concluída');
set local role service_role;
select throws_ok($$ select public.gravar_importacao(pg_temp.v('imp2'), pg_temp.receitas_json('2')) $$, '23505', null,
  'mesmo hash não é concluído duas vezes (Review Focus 1)');
select throws_ok($$ select public.gravar_importacao(pg_temp.v('imp3'),
  jsonb_build_array(jsonb_build_object('titulo', 'Boa', 'tipo', 'doce', 'categoria', 'sobremesa'),
                    jsonb_build_object('titulo', 'Ruim', 'tipo', 'doce', 'categoria', 'inexistente'))) $$, '22P02', null,
  'JSON inválido derruba a página inteira');
reset role;
select is((select count(*) from public.receitas where titulo in ('Moqueca 2', 'Boa'))::int, 0, 'nenhuma receita pela metade');
select is((select status from public.importacoes where id = pg_temp.v('imp3')), 'processando', 'a página com erro continua para refazer');

-- ===== e1 (comum) =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select is((select count(*) from public.lotes)::int + (select count(*) from public.importacoes)::int, 0,
  'comum não lê lotes nem importações');
select is((select count(*) from storage.objects where bucket_id = 'scans')::int, 0, 'comum não lê scans');
select throws_ok($$ select public.gravar_importacao(pg_temp.v('imp3'), '[]') $$, '42501', null, 'comum não chama gravar_importacao');
select throws_ok($$ select public.resolver_sugestao(1, null, true) $$, '42501', null, 'comum não resolve sugestão');
select throws_ok($$ select public.definir_livro_bloqueado('x', true) $$, '42501', null, 'comum não bloqueia livro');
insert into t values ('cam', public.enviar_receita(jsonb_build_object('titulo', 'Da câmera', 'tipo', 'doce', 'categoria', 'sobremesa',
  'passos', jsonb_build_array('Asse.'), 'origem', 'camera',
  'imagem_original', 'envios/00000000-0000-0000-0000-0000000000e1/scan-1.jpg',
  'campos_incertos', jsonb_build_array('titulo', 'hackeado'),
  'sugeridos', jsonb_build_array(jsonb_build_object('nome', 'flor de sal', 'quantidade', 1, 'unidade', 'pitada')))));
insert into t values ('forjada', public.enviar_receita(jsonb_build_object('titulo', 'Forjada', 'tipo', 'doce', 'categoria', 'sobremesa',
  'passos', jsonb_build_array('Asse.'), 'origem', 'livro',
  'imagem_original', 'envios/00000000-0000-0000-0000-0000000000e4/alheio.jpg')));
select lives_ok($$ select public.registrar_extracao_camera(2) $$, 'usuário registra a própria leitura de câmera (função com limite)');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e4","role":"authenticated"}';
select is((select count(*) from public.extracoes_camera)::int, 0, 'não vê as leituras de outro usuário');
reset role;
select is((select origem || '/' || imagem_original || '/' || array_to_string(campos_incertos, ',') || '/' ||
  (select count(*) from public.receita_ingredientes where receita_id = r.id and nome_sugerido = 'flor de sal')
  from public.receitas r where r.id = pg_temp.v('cam')),
  'camera/envios/00000000-0000-0000-0000-0000000000e1/scan-1.jpg/ingredientes,titulo/1',
  'envio pela câmera guarda origem, scan próprio, incertos filtrados e sugestões');
select is((select origem || '/' || coalesce(imagem_original, '-') from public.receitas where id = pg_temp.v('forjada')),
  'usuario/-', 'origem livro e scan de outro usuário são ignorados');

-- ===== e2 (moderador) =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select is((select count(*) from public.importacoes where lote_id = pg_temp.v('lote'))::int, 3, 'moderador lê importações');
select is((select count(*) from storage.objects where bucket_id = 'scans' and name = 'cozinha-baiana/abc.jpg')::int, 1, 'moderador lê scans');
select throws_ok($$ select public.aprovar_receita(pg_temp.v('moq')) $$, 'P0001', 'ingredientes_sugeridos',
  'não aprova com ingrediente sugerido (Review Focus 4)');
select is(public.contar_lote(pg_temp.v('lote')), 1, 'lote não conta receita com sugestão (só a Cocada)');
select throws_ok($$ select public.definir_livro_bloqueado('cozinha-baiana', true) $$, '42501', null, 'moderador não bloqueia livro');
select lives_ok($$ select public.resolver_sugestao((select id from public.receita_ingredientes
  where receita_id = pg_temp.v('moq') and nome_sugerido is not null), null, true) $$, 'moderador cria o ingrediente sugerido');
select is((select array_to_string(campos_incertos, ',') || '/' ||
  (select count(*) from public.receita_ingredientes ri join public.ingredientes i on i.id = ri.ingrediente_id
   where ri.receita_id = r.id and i.nome = 'azeite de dendê')
  from public.receitas r where r.id = pg_temp.v('moq')), 'porcoes/1', 'sugestão resolvida e ingredientes sai dos incertos');
select is(public.aprovar_receita(pg_temp.v('moq')), pg_temp.v('moq'), 'depois de resolver, aprova');

-- ===== e3 (admin) =====
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e3","role":"authenticated"}';
select lives_ok($$ select public.definir_livro_bloqueado('cozinha-baiana', true) $$, 'admin marca livro como não importar');
reset role;

-- Importação em paralelo: dois inserts simultâneos com o mesmo título não podem escolher o mesmo slug.
select ok((select prosrc from pg_proc where proname = 'gerar_slug') like '%pg_advisory_xact_lock%',
  'gerar_slug serializa a escolha do slug (trava por tabela e texto)');

-- Limite da câmera atômico: a contagem e o registro acontecem juntos, com trava por usuário.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select lives_ok($$ select public.registrar_extracao_camera(2) $$, 'segunda leitura dentro do limite');
select throws_ok($$ select public.registrar_extracao_camera(2) $$, 'P0001', 'limite_extracoes', 'terceira leitura passa do limite');
select throws_ok($$ insert into public.extracoes_camera default values $$, '42501', null, 'registro direto (sem a função) é recusado');
reset role;

-- Nova tentativa de uma página substitui a tentativa anterior que não concluiu (erro ou interrompida).
insert into public.importacoes (lote_id, arquivo, pagina, hash, status, erro)
  values (pg_temp.v('lote'), 'cozinha-baiana/p20.jpg', 1, 'hash-retry', 'erro', 'falhou');
insert into public.importacoes (lote_id, arquivo, pagina, hash, status)
  values (pg_temp.v('lote'), 'cozinha-baiana/p20.jpg', 1, 'hash-retry', 'processando');
-- (uma tentativa em andamento não é apagada por outra simultânea: o índice único decide quem conclui)
select is((select string_agg(status, ',') from public.importacoes where hash = 'hash-retry'), 'processando',
  'a tentativa anterior com erro some quando a página é tentada de novo');

select * from finish();
rollback;
