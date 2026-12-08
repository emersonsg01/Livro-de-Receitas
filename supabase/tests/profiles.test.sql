begin;
select plan(11);

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-000000000001', 'a@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-000000000002', 'b@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');

select is((select count(*) from public.profiles where user_id in
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'))::int, 2,
  'trigger cria um perfil por usuário');

-- Review Focus 2: perfil duplicado não quebra nem duplica
select lives_ok($$ insert into public.profiles(user_id) values ('00000000-0000-0000-0000-000000000001') on conflict do nothing $$,
  'perfil duplicado não quebra');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-000000000001')::int, 1,
  'continua um único perfil');

-- Review Focus 4: fronteira de 13 anos
select ok(public.tem_idade_minima('2013-12-07', '2026-12-07'), '13 anos exatamente hoje: aceita');
select ok(not public.tem_idade_minima('2013-12-08', '2026-12-07'), 'faltando um dia: bloqueia');

select ok(exists(select 1 from public.paises where codigo = 'BR'), 'seed tem Brasil');

-- RLS como usuário A
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}';

select is((select count(*) from public.profiles)::int, 1, 'usuário só vê o próprio perfil');
select throws_ok($$ update public.profiles set papel = 'admin' where user_id = auth.uid() $$,
  'sem_permissao', 'não pode se promover');
select throws_ok($$ update public.profiles set data_nascimento = current_date - interval '5 years' where user_id = auth.uid() $$,
  'idade_minima', 'menor de 13 bloqueado no banco');
select lives_ok($$ select public.marcar_senha_trocada() $$, 'marcar_senha_trocada funciona');
select is((select count(*) from public.profiles where user_id = '00000000-0000-0000-0000-000000000002')::int, 0,
  'não enxerga perfil alheio');

select * from finish();
rollback;
