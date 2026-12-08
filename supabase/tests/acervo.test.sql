begin;
select plan(11);

insert into auth.users (id, email, instance_id, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'autor@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a2', 'mod@teste.local', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated');
-- como postgres (sem auth.uid) o gatilho de proteção permite definir o papel
update public.profiles set papel = 'moderador' where user_id = '00000000-0000-0000-0000-0000000000a2';

-- Visitante
set local role anon;
select is((select count(*) from public.receitas where slug = 'receita-pendente-exemplo')::int, 0,
  'visitante não vê receita pendente');
select ok((select count(*) from public.receitas)::int >= 20, 'visitante vê as receitas aprovadas do seed');
select is((select count(*) from public.receita_ingredientes ri
  join public.receitas r on r.id = ri.receita_id where r.slug = 'receita-pendente-exemplo')::int, 0,
  'visitante não vê ingredientes de receita pendente');
reset role;

-- Usuário comum
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
select lives_ok($$ insert into public.receitas (titulo, tipo, categoria, autor_id, status)
  values ('Galinhada', 'salgado', 'prato_principal', auth.uid(), 'pendente') $$,
  'usuário envia receita pendente');
select throws_ok($$ insert into public.receitas (titulo, tipo, categoria, autor_id, status)
  values ('Trapaça', 'doce', 'sobremesa', auth.uid(), 'aprovada') $$,
  '42501', null, 'usuário não publica direto como aprovada');
select is((select count(*) from public.receitas where autor_id = auth.uid())::int, 1,
  'autor enxerga o próprio envio pendente');
select throws_ok($$ update public.receitas set status = 'aprovada' where autor_id = auth.uid() $$, '42501', null,
  'autor não aprova a própria pendente (Fase 3: autor pode corrigir a pendente, mas não mudar o status)');
reset role;
select is((select status::text from public.receitas
  where autor_id = '00000000-0000-0000-0000-0000000000a1'), 'pendente',
  'usuário comum não aprova a própria receita');
select is((select slug from public.receitas
  where autor_id = '00000000-0000-0000-0000-0000000000a1'), 'galinhada-2',
  'slug repetido ganha sufixo');

-- Moderador
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2","role":"authenticated"}';
select is((select count(*) from public.receitas where slug = 'receita-pendente-exemplo')::int, 1,
  'moderador vê pendentes');
select ok((select count(*) from public.receita_ingredientes ri
  join public.receitas r on r.id = ri.receita_id where r.slug = 'receita-pendente-exemplo')::int > 0,
  'moderador vê ingredientes da pendente');

select * from finish();
rollback;
