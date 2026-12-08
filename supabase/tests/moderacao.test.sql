begin;
select plan(39);

-- a1 autor · a2 moderador · a3 outro · a4 bloqueado · a5 admin
insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000b1', 'autor@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'mod@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b3', 'outro@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b4', 'bloq@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b5', 'admin@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000b2';
update public.profiles set papel = 'admin' where user_id = '00000000-0000-0000-0000-0000000000b5';
update public.profiles set bloqueado = true where user_id = '00000000-0000-0000-0000-0000000000b4';

create temp table t (k text primary key, v int);
grant all on t to authenticated;

create function pg_temp.ing(n text) returns int language sql as $$ select id from public.ingredientes where nome = n $$;
create function pg_temp.dados(titulo text, revisao int) returns jsonb language sql as $$
  select jsonb_build_object('titulo', titulo, 'pais_codigo', 'BR', 'tipo', 'salgado', 'categoria', 'prato_principal',
    'passos', jsonb_build_array('Misture tudo.', 'Leve ao fogo.'), 'revisao_de', revisao,
    'ingredientes', jsonb_build_array(
      jsonb_build_object('ingrediente_id', pg_temp.ing('arroz'), 'quantidade', 2, 'unidade', 'xícaras'),
      jsonb_build_object('ingrediente_id', pg_temp.ing('ovo'), 'opcional', true)))
$$;
create function pg_temp.v(chave text) returns int language sql as $$ select v from t where k = chave $$;
grant execute on all functions in schema pg_temp to authenticated;

-- receitas aprovadas de a1 e de a3
insert into public.receitas (titulo, tipo, categoria, autor_id, status) values
  ('Original do autor', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000b1', 'aprovada'),
  ('Receita do outro', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000b3', 'aprovada');
insert into t select 'orig', id from public.receitas where titulo = 'Original do autor';
insert into t select 'outra', id from public.receitas where titulo = 'Receita do outro';
insert into t select 'slug_orig', 0;
insert into public.receita_ingredientes (receita_id, ingrediente_id) values (pg_temp.v('orig'), pg_temp.ing('frango'));

-- ===== a1 (comum) =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}';
insert into t values ('nova', public.enviar_receita(pg_temp.dados('Cuscuz de teste', null)));
select is((select r.status::text || '/' || (r.autor_id = auth.uid())::text || '/' ||
  (select count(*) from public.receita_ingredientes where receita_id = r.id)
  from public.receitas r where r.id = pg_temp.v('nova')), 'pendente/true/2', 'enviar_receita grava pendente do autor com ingredientes');
select lives_ok($$ insert into t values ('rev', public.enviar_receita(pg_temp.dados('Original editado', pg_temp.v('orig')))) $$,
  'autor envia edição da própria receita aprovada');
select is((select titulo || '/' || status from public.receitas where id = pg_temp.v('orig')), 'Original do autor/aprovada',
  'a original continua no ar enquanto a edição espera');
select throws_ok($$ select public.enviar_receita(pg_temp.dados('Outra edição', pg_temp.v('orig'))) $$, '23505', null,
  'só uma edição pendente por receita');
select throws_ok($$ select public.enviar_receita(pg_temp.dados('Invasão', pg_temp.v('outra'))) $$, '42501', null,
  'não edita receita de outro (Review Focus 2)');
select throws_ok($$ select public.aprovar_receita(pg_temp.v('nova')) $$, '42501', null, 'comum não aprova (Review Focus 1)');
select throws_ok($$ select public.aprovar_lote() $$, '42501', null, 'comum não aprova em lote');
select throws_ok($$ select public.mesclar_ingredientes(1, 2) $$, '42501', null, 'comum não mescla ingredientes');
select throws_ok($$ select public.definir_usuario('00000000-0000-0000-0000-0000000000b3', 'moderador', false) $$, '42501', null,
  'comum não muda papéis');
select throws_ok($$ select public.salvar_receita_moderacao(pg_temp.v('nova'), pg_temp.dados('x', null)) $$, '42501', null,
  'comum não usa a edição da moderação');
update public.receitas set titulo = 'Mudei direto' where id = pg_temp.v('orig');

-- ===== a4 (bloqueado) =====
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b4","role":"authenticated"}';
select throws_ok($$ select public.enviar_receita(pg_temp.dados('Bloqueado', null)) $$, 'P0001', 'bloqueado',
  'bloqueado não envia receita');
select throws_ok($$ insert into public.receitas (titulo, tipo, categoria, autor_id, status)
  values ('Direto', 'doce', 'sobremesa', auth.uid(), 'pendente') $$, '42501', null, 'bloqueado não insere direto');

-- ===== a2 (moderador) =====
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select throws_ok($$ select public.rejeitar_receita(pg_temp.v('nova'), ' ') $$, 'P0001', 'motivo_obrigatorio',
  'rejeitar exige motivo');
select lives_ok($$ select public.rejeitar_receita(pg_temp.v('nova'), 'Faltam as quantidades') $$, 'moderador rejeita com motivo');
select is((select status || '/' || motivo_rejeicao from public.receitas where id = pg_temp.v('nova')),
  'rejeitada/Faltam as quantidades', 'rejeição grava status e motivo');
select is(public.aprovar_receita(pg_temp.v('rev')), pg_temp.v('orig'), 'aprovar a edição devolve o id da original');
select is((select r.titulo || '/' || (select count(*) from public.receita_ingredientes where receita_id = r.id) || '/' ||
  (select count(*) from public.receitas where id = pg_temp.v('rev')) || '/' || r.status
  from public.receitas r where r.id = pg_temp.v('orig')), 'Original editado/2/0/aprovada',
  'edição aprovada substitui a original e some');
reset role;

insert into public.lotes (id, livro) values (77, 'teste-77');
-- lote 77: sem incerteza, com incerteza e uma edição sem incerteza
insert into public.receitas (titulo, tipo, categoria, autor_id, status, origem, lote_id, campos_incertos, revisao_de) values
  ('Lote certa', 'doce', 'sobremesa', null, 'pendente', 'livro', 77, '{}', null),
  ('Lote incerta', 'doce', 'sobremesa', null, 'pendente', 'livro', 77, '{quantidade}', null),
  ('Outra editada', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000b3', 'pendente', 'usuario', 77, '{}', pg_temp.v('outra'));
-- juntar: duas pendentes
insert into public.receitas (titulo, tipo, categoria, autor_id, status, passos) values
  ('Junta um', 'doce', 'sobremesa', '00000000-0000-0000-0000-0000000000b3', 'pendente', '{a}'),
  ('Junta dois', 'doce', 'sobremesa', '00000000-0000-0000-0000-0000000000b3', 'pendente', '{b}');
insert into t select 'j1', id from public.receitas where titulo = 'Junta um';
insert into t select 'j2', id from public.receitas where titulo = 'Junta dois';
insert into public.receita_ingredientes (receita_id, ingrediente_id) values
  (pg_temp.v('j1'), pg_temp.ing('arroz')), (pg_temp.v('j2'), pg_temp.ing('arroz')), (pg_temp.v('j2'), pg_temp.ing('ovo'));
insert into public.ingredientes (nome, sinonimos) values ('aipim2', '{aipim dois}');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b2","role":"authenticated"}';
select is(public.contar_lote(77), 1, 'contar_lote conta só as sem incerteza');
select is(public.aprovar_lote(77), 1, 'aprovar_lote aprova as sem incerteza (Review Focus 4)');
select is((select status::text from public.receitas where titulo = 'Lote incerta'), 'pendente', 'a incerta fica na fila');
select is((select titulo from public.receitas where id = pg_temp.v('outra')), 'Receita do outro',
  'edição de usuário não entra no lote (revisão individual)');
select throws_ok($$ select public.juntar_receitas(pg_temp.v('j1'), pg_temp.v('j1')) $$, 'P0001', 'juntar_invalido',
  'não junta a receita com ela mesma (Review Focus 5)');
select throws_ok($$ select public.juntar_receitas(pg_temp.v('j1'), pg_temp.v('orig')) $$, 'P0001', 'juntar_invalido',
  'não junta com receita aprovada');
select lives_ok($$ select public.juntar_receitas(pg_temp.v('j1'), pg_temp.v('j2')) $$, 'junta duas pendentes');
select is((select array_to_string(r.passos, ',') || '/' || (select count(*) from public.receita_ingredientes where receita_id = r.id)
  || '/' || (select count(*) from public.receitas where id = pg_temp.v('j2'))
  from public.receitas r where r.id = pg_temp.v('j1')), 'a,b/2/0', 'passos somados, ingredientes sem duplicar, a outra some');
insert into public.receita_ingredientes (receita_id, ingrediente_id) values (pg_temp.v('j1'), pg_temp.ing('aipim2'));
select throws_ok($$ select public.mesclar_ingredientes(pg_temp.ing('arroz'), pg_temp.ing('arroz')) $$, 'P0001', 'mescla_invalida',
  'não mescla em si mesmo (Review Focus 5)');
select throws_ok($$ select public.mesclar_ingredientes(pg_temp.ing('peito de frango'), pg_temp.ing('frango')) $$, 'P0001',
  'mescla_invalida', 'não mescla o pai em um descendente');
select lives_ok($$ select public.mesclar_ingredientes(pg_temp.ing('mandioca'), pg_temp.ing('aipim2')) $$, 'mescla aipim2 em mandioca');
select is((select (exists (select 1 from public.receita_ingredientes where receita_id = pg_temp.v('j1') and ingrediente_id = pg_temp.ing('mandioca')))::text
  || '/' || ('aipim2' = any(sinonimos) and 'aipim dois' = any(sinonimos))::text || '/' || (pg_temp.ing('aipim2') is null)::text
  from public.ingredientes where nome = 'mandioca'), 'true/true/true', 'receitas repassadas, sinônimos somados, removido some');
select lives_ok($$ select public.salvar_receita_moderacao(pg_temp.v('j1'), pg_temp.dados('Junta editada', null)) $$,
  'moderador edita a receita');
select is((select titulo || '/' || status from public.receitas where id = pg_temp.v('j1')), 'Junta editada/pendente',
  'edição da moderação mantém o status');
select lives_ok($$ insert into t values ('prato', public.criar_prato('Prato de teste', 'Descrição')) $$, 'moderador cria prato');
select is((select status::text from public.pratos where id = pg_temp.v('prato')), 'aprovada', 'prato criado já aprovado');
select lives_ok($$ select public.ligar_prato(pg_temp.v('j1'), pg_temp.v('prato')) $$, 'liga receita ao prato');
select throws_ok($$ select public.definir_usuario('00000000-0000-0000-0000-0000000000b3', 'moderador', false) $$, '42501', null,
  'moderador não muda papéis');
select ok(exists (select 1 from public.listar_usuarios('outro@') where email = 'outro@teste.local'), 'listar_usuarios busca por e-mail');

-- ===== a5 (admin) =====
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b5","role":"authenticated"}';
select throws_ok($$ select public.definir_usuario('00000000-0000-0000-0000-0000000000b5', 'usuario', false) $$, 'P0001',
  'proprio_usuario', 'admin não altera a si mesmo');
select lives_ok($$ select public.definir_usuario('00000000-0000-0000-0000-0000000000b3', 'moderador', true) $$, 'admin promove e bloqueia');
reset role;
select is((select papel || '/' || bloqueado from public.profiles where user_id = '00000000-0000-0000-0000-0000000000b3'),
  'moderador/true', 'papel e bloqueio gravados');

select * from finish();
rollback;
