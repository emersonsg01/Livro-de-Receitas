begin;
select plan(10);

-- Correções da revisão final da Fase 3: escrita direta nas tabelas e aprovação em lote.
-- c1 autor · c2 vítima · c3 moderador
insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'c1@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'c3@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000c3';

create temp table t (k text primary key, v int);
grant all on t to authenticated;
create function pg_temp.v(chave text) returns int language sql as $$ select v from t where k = chave $$;
grant execute on all functions in schema pg_temp to authenticated;

insert into public.receitas (titulo, tipo, categoria, autor_id, status) values
  ('Receita da vítima', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000c2', 'aprovada'),
  ('Pendente do autor', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000c1', 'pendente');
insert into t select 'vitima', id from public.receitas where titulo = 'Receita da vítima';
insert into t select 'pend', id from public.receitas where titulo = 'Pendente do autor';
-- Revisão forjada (autor diferente do da original), como se tivesse escapado da RLS.
insert into public.receitas (titulo, tipo, categoria, autor_id, status, revisao_de) values
  ('Vandalizada', 'salgado', 'prato_principal', '00000000-0000-0000-0000-0000000000c1', 'pendente', pg_temp.v('vitima'));
insert into t select 'forjada', id from public.receitas where titulo = 'Vandalizada';
insert into public.lotes (id, livro) values (88, 'teste-88');
-- Lote 88: uma importada (livro), um envio de usuário e uma edição, todas sem incerteza.
insert into public.receitas (titulo, tipo, categoria, autor_id, status, origem, lote_id, revisao_de) values
  ('Importada 88', 'doce', 'sobremesa', null, 'pendente', 'livro', 88, null),
  ('Usuário 88', 'doce', 'sobremesa', '00000000-0000-0000-0000-0000000000c1', 'pendente', 'usuario', 88, null);

-- ===== c1 (comum) =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select throws_ok($$ insert into public.receitas (titulo, tipo, categoria, autor_id, status, imagem, origem)
  values ('Direto', 'doce', 'sobremesa', auth.uid(), 'pendente', 'https://evil.example/x.png', 'livro') $$, '42501', null,
  'usuário não insere direto na tabela de receitas (só por enviar_receita)');
update public.receitas set revisao_de = pg_temp.v('vitima'), imagem = 'https://evil.example/x.png' where id = pg_temp.v('pend');
select throws_ok($$ insert into public.receita_ingredientes (receita_id, ingrediente_id)
  values (pg_temp.v('pend'), (select id from public.ingredientes where nome = 'arroz')) $$, '42501', null,
  'usuário não escreve ingredientes direto');
select throws_ok($$ insert into public.fotos_pratos (receita_id, usuario_id, imagem, status)
  values (pg_temp.v('vitima'), auth.uid(), 'envios/00000000-0000-0000-0000-0000000000c2/x.jpg', 'pendente') $$, '42501', null,
  'foto só com arquivo da própria pasta');
select lives_ok($$ insert into public.fotos_pratos (receita_id, usuario_id, imagem, status)
  values (pg_temp.v('vitima'), auth.uid(), 'envios/00000000-0000-0000-0000-0000000000c1/x.jpg', 'pendente') $$,
  'foto com arquivo da própria pasta entra');
reset role;
select is((select coalesce(revisao_de, 0) || '/' || coalesce(imagem, '-') from public.receitas where id = pg_temp.v('pend')), '0/-',
  'autor não muda revisao_de nem imagem da própria pendente');

-- ===== c3 (moderador) =====
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';
select throws_ok($$ select public.aprovar_receita(pg_temp.v('forjada')) $$, '42501', null,
  'aprovar recusa edição de quem não é o autor da original');
select is((select titulo from public.receitas where id = pg_temp.v('vitima')), 'Receita da vítima', 'a original da vítima fica intacta');
select is(public.contar_lote(88), 1, 'lote conta só as importadas, não envios de usuário');
select is(public.aprovar_lote(88), 1, 'lote aprova só a importada');
select is((select status::text from public.receitas where titulo = 'Usuário 88'), 'pendente',
  'envio de usuário continua na fila individual');
reset role;

select * from finish();
rollback;
