begin;
select plan(7);

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'dono@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'mod2@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'xereta@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000c2';

select is((select public::text from storage.buckets where id = 'envios'), 'false', 'bucket envios é privado');
select is((select public::text from storage.buckets where id = 'fotos'), 'true', 'bucket fotos é público');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id)
  values ('envios', '00000000-0000-0000-0000-0000000000c1/a.jpg', auth.uid()::text) $$, 'dono envia na própria pasta');
select throws_ok($$ insert into storage.objects (bucket_id, name, owner_id)
  values ('envios', '00000000-0000-0000-0000-0000000000c3/b.jpg', auth.uid()::text) $$, '42501', null, 'não envia na pasta de outro');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated"}';
select is((select count(*) from storage.objects where bucket_id = 'envios')::int, 0,
  'outro usuário não lê envio alheio (Review Focus 3)');
reset role;

set local role anon;
select is((select count(*) from storage.objects where bucket_id = 'envios')::int, 0, 'visitante não lê envios');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}';
select is((select count(*) from storage.objects where bucket_id = 'envios' and name like '00000000-0000-0000-0000-0000000000c1/%')::int, 1, 'moderador lê envios');

select * from finish();
rollback;
