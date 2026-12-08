begin;
select plan(19);

-- Dados isolados para as regras de ingredientes
insert into public.ingredientes (nome, basico) values ('t-frango', false), ('t-arroz', false), ('t-sal', true),
  ('t-salsa', false), ('t-feijao', false);
insert into public.ingredientes (nome, pai_id) values ('t-peito', (select id from public.ingredientes where nome = 't-frango'));

insert into public.receitas (slug, titulo, tipo, categoria, status, pais_id) values
  ('t-r1', 'T R1 peito', 'salgado', 'prato_principal', 'aprovada', (select id from public.paises where codigo = 'AQ')),
  ('t-r2', 'T R2 frango', 'salgado', 'prato_principal', 'aprovada', (select id from public.paises where codigo = 'AQ')),
  ('t-r3', 'T R3 feijao', 'salgado', 'prato_principal', 'aprovada', (select id from public.paises where codigo = 'AQ')),
  ('t-r4', 'T R4 pendente', 'salgado', 'prato_principal', 'pendente', (select id from public.paises where codigo = 'AQ'));

insert into public.receita_ingredientes (receita_id, ingrediente_id, ordem, opcional)
select r.id, i.id, v.ordem, v.opc from (values
  ('t-r1', 't-peito', 1, false), ('t-r1', 't-arroz', 2, false), ('t-r1', 't-sal', 3, false), ('t-r1', 't-salsa', 4, true),
  ('t-r2', 't-frango', 1, false), ('t-r2', 't-arroz', 2, false),
  ('t-r3', 't-arroz', 1, false), ('t-r3', 't-feijao', 2, false),
  ('t-r4', 't-arroz', 1, false)
) v(slug, ing, ordem, opc)
join public.receitas r on r.slug = v.slug join public.ingredientes i on i.nome = v.ing;

create temp table ids as select
  (select id from public.ingredientes where nome = 't-frango') frango,
  (select id from public.ingredientes where nome = 't-peito') peito,
  (select id from public.ingredientes where nome = 't-arroz') arroz;
grant select on ids to anon;
set local role anon;

-- Review Focus 1: sinônimos no autocompletar
select is((select nome from public.sugerir_ingredientes('aipim') limit 1), 'mandioca', 'aipim sugere mandioca');
select is((select nome from public.sugerir_ingredientes('macaxeira') limit 1), 'mandioca', 'macaxeira sugere mandioca');
select is((select casou from public.sugerir_ingredientes('aipim') limit 1), 'aipim', 'mostra o termo que casou');
select is((select count(*) from public.sugerir_ingredientes('mandi') where nome = 'mandioca')::int, 1, 'canônico não se repete');

-- Família, básicos e opcionais
select is((select porcentagem from public.buscar_receitas(array[(select frango from ids), (select arroz from ids)]) where slug = 't-r1'),
  100, 'pai satisfaz o filho; sal e opcional não contam');
select is((select porcentagem from public.buscar_receitas(array[(select frango from ids), (select arroz from ids)]) where slug = 't-r2'),
  100, 'pai satisfaz ele mesmo');
select is((select faltando from public.buscar_receitas(array[(select peito from ids), (select arroz from ids)]) where slug = 't-r2'),
  array['t-frango'], 'filho não satisfaz o pai');
select is((select faltando from public.buscar_receitas(array[(select frango from ids), (select arroz from ids)], null, true) where slug = 't-r1'),
  array['t-sal'], 'contar_basicos inclui o sal');

-- Faltando até N
select is((select count(*) from public.buscar_receitas(array[(select arroz from ids)], 0) where slug = 't-r3')::int, 0,
  'max_faltando 0 exclui quem falta algo');
select is((select count(*) from public.buscar_receitas(array[(select arroz from ids)], 1) where slug = 't-r3')::int, 1,
  'max_faltando 1 inclui');
select ok((select bool_and(tenho >= 1) from public.buscar_receitas(array[(select arroz from ids)])), 'com ingredientes, exige ter ao menos um');

-- Ordem: mais porcentagem primeiro
select is((select array_agg(slug order by ord) from (select slug, row_number() over () ord
  from public.buscar_receitas(array[(select peito from ids), (select arroz from ids)], null, false, null, null, null, null, 'AQ')) x),
  array['t-r1', 't-r2', 't-r3'], 'ordena por porcentagem');

-- Review Focus 2: sem ingredientes
select is((select count(*) from public.buscar_receitas() where slug = 't-r4')::int, 0, 'nunca traz pendente');
select ok((select bool_and(a.titulo <= b.titulo) from
  (select titulo, row_number() over () n from public.buscar_receitas('{}', null, false, null, null, null, null, null, null, null, 100)) a
  join (select titulo, row_number() over () n from public.buscar_receitas('{}', null, false, null, null, null, null, null, null, null, 100)) b
  on b.n = a.n + 1), 'sem ingredientes: ordem alfabética');

-- Nome tolerante e filtros
select ok(exists(select 1 from public.buscar_receitas(termo => 'galinhda') where slug = 'galinhada'), 'erro de digitação acha Galinhada');
select ok((select bool_and(pais_codigo = 'BR') from public.buscar_receitas(pais_f => 'BR')), 'filtro de país');
select ok((select bool_and(tipo = 'doce') from public.buscar_receitas(tipo_f => 'doce')), 'filtro de tipo');

-- Revisão final: países com receitas aprovadas vêm do banco (sem o teto de 1000 linhas do PostgREST)
select is(
  (select count(*) from public.paises_com_receitas())::int,
  (select count(distinct pais_id) from public.receitas where status = 'aprovada' and revisao_de is null and pais_id is not null)::int,
  'paises_com_receitas: um por país com receita aprovada');
select ok(
  not exists (select 1 from public.paises_com_receitas() pc join public.paises p on p.codigo = pc.codigo
    where not exists (select 1 from public.receitas r where r.pais_id = p.id and r.status = 'aprovada')),
  'paises_com_receitas: nenhum país só com pendentes');
select * from finish();
rollback;
