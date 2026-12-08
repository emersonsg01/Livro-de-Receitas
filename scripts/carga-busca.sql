-- Medição de desempenho da busca: 5.000 receitas sintéticas numa transação desfeita no fim.
-- Uso: docker exec -i <container do banco> psql -U postgres < scripts/carga-busca.sql
begin;
insert into public.receitas (slug, titulo, tipo, categoria, status, pais_id, tempo_preparo_min)
select 'carga-' || g, 'Receita de carga ' || g, (array['doce','salgado'])[1 + g % 2]::public.tipo_receita,
  'prato_principal', 'aprovada', (select id from public.paises order by random() limit 1), 10 + g % 120
from generate_series(1, 5000) g;
insert into public.receita_ingredientes (receita_id, ingrediente_id, ordem, opcional)
select r.id, i.id, row_number() over (partition by r.id), random() < .1
from public.receitas r
cross join lateral (select id from public.ingredientes where r.id > 0 order by random() limit 8) i
where r.slug like 'carga-%';
analyze public.receitas; analyze public.receita_ingredientes;
\timing on
explain (analyze, buffers off, summary on) select * from public.buscar_receitas(
  array[(select id from public.ingredientes where nome = 'frango'), (select id from public.ingredientes where nome = 'arroz'),
        (select id from public.ingredientes where nome = 'cebola')], 3);
select count(*) from public.buscar_receitas(array[(select id from public.ingredientes where nome = 'frango')], 10);
select count(*) from public.buscar_receitas(termo => 'carga 4321');
rollback;
