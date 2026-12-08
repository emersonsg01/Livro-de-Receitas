begin;
select plan(8);

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000f1', 'fb@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  values ('998877', '00000000-0000-0000-0000-0000000000f1', '{"sub":"998877"}', 'facebook', now(), now());

select is(public.usuario_por_identidade('facebook', '998877'), '00000000-0000-0000-0000-0000000000f1'::uuid, 'acha o usuário pela identidade do Facebook');
select is(public.usuario_por_identidade('facebook', '000'), null, 'identidade desconhecida: null');
select is(public.usuario_por_identidade('google', '998877'), null, 'provedor faz parte da chave');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select throws_ok($$ select public.usuario_por_identidade('facebook', '998877') $$, '42501', null, 'usuário logado não consulta identidades');
select is((select count(*) from public.pedidos_exclusao)::int, 0, 'usuário logado não lê pedidos de exclusão');
select throws_ok($$ insert into public.pedidos_exclusao (codigo, status) values ('abcdefghijklmnop', 'concluido') $$, '42501', null, 'usuário logado não grava pedidos de exclusão');
reset role;
-- JWT ainda válido de quem já não tem perfil (conta em exclusão ou excluída): não sobe arquivo.
insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000f2', 'sai@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
delete from public.profiles where user_id = '00000000-0000-0000-0000-0000000000f2';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('envios', '00000000-0000-0000-0000-0000000000f2/x.jpg', '00000000-0000-0000-0000-0000000000f2') $$, '42501', null, 'sem perfil não envia arquivo');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id) values ('envios', '00000000-0000-0000-0000-0000000000f1/x.jpg', '00000000-0000-0000-0000-0000000000f1') $$, 'com perfil envia na própria pasta');
select * from finish();
rollback;
