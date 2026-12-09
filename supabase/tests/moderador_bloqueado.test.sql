begin;
select plan(4);

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'modbloq@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.receitas (titulo, tipo, categoria, status, passos)
  values ('Pendente do teste de bloqueio', 'salgado', 'sopa', 'pendente', array['Misture.']);

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select ok(public.eh_moderador(), 'moderador ativo é moderador');

reset role;
set local request.jwt.claims = '{}';
update public.profiles set bloqueado = true where user_id = '00000000-0000-0000-0000-0000000000c1';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
set local role authenticated;
select ok(not public.eh_moderador(), 'moderador bloqueado deixa de ser moderador');
select is((select count(*)::int from public.receitas where titulo = 'Pendente do teste de bloqueio'), 0, 'bloqueado não vê receitas pendentes');
select throws_ok($$ select public.exigir_moderador() $$, '42501', null, 'bloqueado não passa em exigir_moderador');

select * from finish();
rollback;
