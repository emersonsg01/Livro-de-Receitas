-- Busca: sugestões de ingredientes (com sinônimos) e busca de receitas por ingredientes + filtros.
-- security invoker (padrão): a RLS vale para quem chama.

create function public.sugerir_ingredientes(q text, limite int default 8)
returns table(id int, nome text, casou text)
language sql stable
set search_path = ''
as $$
  with alvo as (
    select regexp_replace(public.imutavel_unaccent(lower(trim(coalesce(q, '')))), '[%_\\]', '', 'g') as t
  ),
  termos as (
    select i.id, i.nome, termo, public.imutavel_unaccent(lower(termo)) as norm, termo = i.nome as eh_nome
    from public.ingredientes i, unnest(array[i.nome] || i.sinonimos) as termo
  ),
  pontuados as (
    select tm.*, tm.norm like a.t || '%' as prefixo, tm.norm like '%' || a.t || '%' as contem,
      extensions.similarity(tm.norm, a.t) as sim
    from termos tm, alvo a
    where length(a.t) > 0
      and (tm.norm like '%' || a.t || '%' or extensions.similarity(tm.norm, a.t) > 0.3)
  ),
  melhor as (
    select distinct on (p.id) p.id, p.nome, p.termo as casou, p.prefixo, p.contem, p.sim
    from pontuados p
    order by p.id, p.prefixo desc, p.contem desc, p.eh_nome desc, p.sim desc
  )
  select m.id, m.nome, m.casou from melhor m
  order by m.prefixo desc, m.contem desc, m.sim desc, m.nome
  limit greatest(1, least(coalesce(limite, 8), 50))
$$;

create function public.buscar_receitas(
  ing int[] default '{}',
  max_faltando int default null,
  contar_basicos boolean default false,
  termo text default null,
  tipo_f public.tipo_receita default null,
  categoria_f public.categoria_receita default null,
  continente_f smallint default null,
  pais_f char(2) default null,
  tempo_max int default null,
  dificuldade_f public.dificuldade_receita default null,
  limite int default 24,
  deslocamento int default 0
)
returns table(
  id int, slug text, titulo text, tipo public.tipo_receita, categoria public.categoria_receita,
  pais_codigo char(2), pais_nome text, tempo_total int, dificuldade public.dificuldade_receita,
  imagem text, prato_nome text, total int, tenho int, faltando text[], porcentagem int, total_resultados bigint
)
language plpgsql stable
set search_path = ''
as $$
begin
  -- SQL dinâmico: cada chamada recebe um plano feito para os valores reais dos filtros.
  -- Com plano genérico (função SQL), 5 mil receitas levavam ~44 s; assim, ~60 ms.
  return query execute $q$
  with recursive marcados as (
    -- os marcados e todos os seus descendentes (marcar o pai satisfaz os filhos)
    select i.id from public.ingredientes i where i.id = any(coalesce($1, '{}'))
    union
    select f.id from public.ingredientes f join marcados m on f.pai_id = m.id
  ),
  busca as (
    select public.imutavel_unaccent(lower(trim($4))) as t,
           cardinality(coalesce($1, '{}')) > 0 as com_ing
  ),
  base as (
    select r.id, r.slug, r.titulo, r.tipo, r.categoria, p.codigo as pais_codigo, p.nome as pais_nome,
      (coalesce(r.tempo_preparo_min, 0) + coalesce(r.tempo_cozimento_min, 0))::int as tempo_total,
      r.dificuldade, r.imagem, pr.nome as prato_nome
    from public.receitas r
    left join public.paises p on p.id = r.pais_id
    left join public.pratos pr on pr.id = r.prato_id
    cross join busca b
    where r.status = 'aprovada' and r.revisao_de is null
      and ($5 is null or r.tipo = $5)
      and ($6 is null or r.categoria = $6)
      and ($7 is null or p.continente_id = $7)
      and ($8 is null or p.codigo = upper($8))
      and ($9 is null or coalesce(r.tempo_preparo_min, 0) + coalesce(r.tempo_cozimento_min, 0) <= $9)
      and ($10 is null or r.dificuldade = $10)
      and (b.t is null or b.t = '' or exists (
        select 1 from unnest(array[r.titulo, r.nome_original, pr.nome]) as alvo(txt)
        where txt is not null and (
          public.imutavel_unaccent(lower(txt)) like '%' || b.t || '%'
          or extensions.word_similarity(b.t, public.imutavel_unaccent(lower(txt))) >= 0.5)))
  ),
  contagem as (
    select b.id,
      count(ri.id) filter (where c.conta)::int as total,
      count(ri.id) filter (where c.conta and ri.ingrediente_id in (select id from marcados))::int as tenho,
      coalesce(array_agg(i.nome order by ri.ordem)
        filter (where c.conta and ri.ingrediente_id not in (select id from marcados)), '{}') as faltando
    from base b
    left join public.receita_ingredientes ri on ri.receita_id = b.id
    left join public.ingredientes i on i.id = ri.ingrediente_id
    cross join lateral (select ri.id is not null and not ri.opcional and ($3 or not i.basico) as conta) c
    group by b.id
  ),
  resultado as (
    select b.*, c.total, c.tenho, c.faltando,
      coalesce(round(100.0 * c.tenho / nullif(c.total, 0)), 100)::int as porcentagem
    from base b join contagem c on c.id = b.id cross join busca s
    where not s.com_ing
       or (c.tenho >= 1 and ($2 is null or cardinality(c.faltando) <= $2))
  )
  select r.id, r.slug, r.titulo, r.tipo, r.categoria, r.pais_codigo, r.pais_nome, r.tempo_total, r.dificuldade,
    r.imagem, r.prato_nome, r.total, r.tenho, r.faltando, r.porcentagem, count(*) over () as total_resultados
  from resultado r cross join busca s
  order by
    case when s.com_ing then -r.porcentagem else 0 end,
    case when s.com_ing then cardinality(r.faltando) else 0 end,
    r.titulo
  limit greatest(1, least(coalesce($11, 24), 100))
  offset greatest(0, coalesce($12, 0))
  $q$
  using ing, max_faltando, contar_basicos, termo, tipo_f, categoria_f, continente_f, pais_f, tempo_max, dificuldade_f, limite, deslocamento;
end;
$$;

-- Países que têm receita aprovada, para o filtro e o contador do início (agregado no banco).
create function public.paises_com_receitas()
returns table(codigo char(2), nome text)
language sql stable
set search_path = ''
as $$
  select p.codigo, p.nome from public.paises p
  where exists (select 1 from public.receitas r
    where r.pais_id = p.id and r.status = 'aprovada' and r.revisao_de is null)
  order by p.nome
$$;

grant execute on function public.paises_com_receitas() to anon, authenticated;
grant execute on function public.sugerir_ingredientes(text, int) to anon, authenticated;
grant execute on function public.buscar_receitas(int[], int, boolean, text, public.tipo_receita, public.categoria_receita,
  smallint, char, int, public.dificuldade_receita, int, int) to anon, authenticated;
