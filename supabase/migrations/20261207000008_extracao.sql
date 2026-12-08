-- Fase 4: extração com IA (importação de livros e câmera).

-- ===== Tabelas =====
create table public.lotes (
  id serial primary key,
  livro text not null,
  criado_em timestamptz not null default now()
);

create table public.importacoes (
  id serial primary key,
  lote_id int not null references public.lotes(id) on delete cascade,
  arquivo text not null,
  pagina int not null default 1,
  hash text not null,
  status text not null default 'processando' check (status in ('processando', 'concluida', 'erro')),
  receitas_geradas int not null default 0,
  erro text,
  tokens_entrada int not null default 0,
  tokens_saida int not null default 0,
  -- custo da página em US$ (0 com IA local), calculado pelo importador com o preço do provedor usado
  custo_usd numeric(12, 6) not null default 0,
  criado_em timestamptz not null default now()
);
-- Um mesmo conteúdo de página só é concluído uma vez (importação retomável).
create unique index importacoes_hash_concluida on public.importacoes(hash) where status = 'concluida';
create index importacoes_lote_idx on public.importacoes(lote_id, status);

create table public.livros_bloqueados (
  livro text primary key,
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now()
);

create table public.extracoes_camera (
  id serial primary key,
  usuario_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index extracoes_camera_usuario_idx on public.extracoes_camera(usuario_id, criado_em);

-- lote_id era um número solto até aqui; sem tabela de lotes, não há a que apontar.
update public.receitas set lote_id = null where lote_id is not null;
alter table public.receitas
  add constraint receitas_lote_fk foreign key (lote_id) references public.lotes(id) on delete set null,
  add column imagem_sugerida text;

-- Ingrediente que a IA leu mas não existe no cadastro: fica como sugestão para a moderação.
alter table public.receita_ingredientes
  alter column ingrediente_id drop not null,
  add column nome_sugerido text,
  add constraint receita_ingredientes_ingrediente_ou_sugestao
    check ((ingrediente_id is not null) <> (nome_sugerido is not null));

-- ===== RLS =====
alter table public.lotes enable row level security;
alter table public.importacoes enable row level security;
alter table public.livros_bloqueados enable row level security;
alter table public.extracoes_camera enable row level security;

create policy "moderação lê" on public.lotes for select using (public.eh_moderador());
create policy "moderação lê" on public.importacoes for select using (public.eh_moderador());
create policy "moderação lê" on public.livros_bloqueados for select using (public.eh_moderador());
create policy "registra a própria" on public.extracoes_camera for insert to authenticated
  with check (usuario_id = auth.uid() and not public.eh_bloqueado());
create policy "lê as próprias" on public.extracoes_camera for select to authenticated
  using (usuario_id = auth.uid());

grant select on public.lotes, public.importacoes, public.livros_bloqueados to authenticated;
grant select, insert on public.extracoes_camera to authenticated;
grant usage on sequence public.extracoes_camera_id_seq to authenticated;

-- ===== Funções =====

-- Campos que a IA pode marcar como incertos (igual a CAMPOS_EXTRAIVEIS em src/lib/ia/esquema.ts).
create function public.campos_extraiveis() returns text[]
language sql immutable set search_path = '' as $$
  select array['titulo', 'nome_original', 'pais', 'tipo', 'categoria', 'porcoes', 'tempo_preparo_min',
    'tempo_cozimento_min', 'dificuldade', 'ingredientes', 'passos', 'dicas']
$$;

create function public.filtrar_incertos(campos jsonb, com_sugestao boolean) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array(select distinct x from (
      select jsonb_array_elements_text(case when jsonb_typeof(campos) = 'array' then campos else '[]'::jsonb end) x
      union all select 'ingredientes' where com_sugestao) c
    where x = any(public.campos_extraiveis()) order by x), '{}')
$$;

-- Ingredientes: linhas com ingrediente do cadastro são reescritas (preservando o texto original
-- de quem continua); sugestões da IA sobrevivem à edição pelo formulário, que não as envia.
create or replace function public.gravar_ingredientes(rid int, itens jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  with velhos as (
    delete from public.receita_ingredientes where receita_id = rid and ingrediente_id is not null
    returning ingrediente_id, texto_original
  )
  insert into public.receita_ingredientes
    (receita_id, ingrediente_id, nome_sugerido, ordem, quantidade, unidade, observacao, opcional, texto_original)
  select rid, i.ing,
    case when i.ing is null then left(nullif(trim(e->>'nome_sugerido'), ''), 80) end,
    n::int, nullif(e->>'quantidade', '')::numeric, nullif(trim(e->>'unidade'), ''), nullif(trim(e->>'observacao'), ''),
    coalesce((e->>'opcional')::boolean, false),
    coalesce(left(nullif(trim(e->>'texto_original'), ''), 300),
      (select v.texto_original from velhos v where v.ingrediente_id = i.ing and v.texto_original is not null limit 1))
  from jsonb_array_elements(coalesce(itens, '[]'::jsonb)) with ordinality as x(e, n)
  cross join lateral (select nullif(e->>'ingrediente_id', '')::int as ing) i
  where i.ing is not null or nullif(trim(e->>'nome_sugerido'), '') is not null;
end $$;

create function public.tem_sugestao(rid int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.receita_ingredientes where receita_id = rid and nome_sugerido is not null)
$$;

-- Envio pelo formulário ou pela câmera.
create or replace function public.enviar_receita(dados jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rev int := nullif(dados->>'revisao_de', '')::int;
  rid int;
  scan text := dados->>'imagem_original';
begin
  if uid is null then raise exception 'sem_login' using errcode = '42501'; end if;
  if public.eh_bloqueado() then raise exception 'bloqueado'; end if;
  if rev is not null and not exists (select 1 from public.receitas
      where id = rev and autor_id = uid and status = 'aprovada') then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  insert into public.receitas (titulo, tipo, categoria, autor_id, status, origem, revisao_de, imagem_original)
  values (trim(dados->>'titulo'), (dados->>'tipo')::public.tipo_receita, (dados->>'categoria')::public.categoria_receita,
    uid, 'pendente', case when dados->>'origem' = 'camera' then 'camera' else 'usuario' end::public.origem_receita, rev,
    case when scan like 'envios/' || uid::text || '/%' and scan not like '%..%' then scan end)
  returning id into rid;
  perform public.aplicar_conteudo(rid, dados);
  insert into public.receita_ingredientes (receita_id, nome_sugerido, ordem, quantidade, unidade)
  select rid, left(trim(e->>'nome'), 80), 1000 + n::int, nullif(e->>'quantidade', '')::numeric, left(nullif(trim(e->>'unidade'), ''), 40)
  from jsonb_array_elements(case when jsonb_typeof(dados->'sugeridos') = 'array' then dados->'sugeridos' else '[]'::jsonb end)
    with ordinality as x(e, n)
  where nullif(trim(e->>'nome'), '') is not null and n <= 50;
  update public.receitas set campos_incertos = public.filtrar_incertos(dados->'campos_incertos', public.tem_sugestao(rid))
  where id = rid;
  return rid;
end $$;

-- Grava as receitas extraídas de uma página e conclui a importação, numa só transação.
create function public.gravar_importacao(imp int, receitas jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  i public.importacoes;
  r jsonb;
  rid int;
  n int := 0;
begin
  select * into i from public.importacoes where id = imp and status <> 'concluida' for update;
  if not found then raise exception 'importacao_invalida'; end if;
  for r in select * from jsonb_array_elements(coalesce(receitas, '[]'::jsonb)) loop
    insert into public.receitas (titulo, tipo, categoria, status, origem, lote_id, fonte, imagem_original, imagem_sugerida)
    values (trim(r->>'titulo'), (r->>'tipo')::public.tipo_receita, (r->>'categoria')::public.categoria_receita,
      'pendente', 'livro', i.lote_id, nullif(trim(r->>'fonte'), ''), nullif(r->>'imagem_original', ''),
      nullif(r->>'imagem_sugerida', ''))
    returning id into rid;
    perform public.aplicar_conteudo(rid, r);
    update public.receitas set campos_incertos = public.filtrar_incertos(r->'campos_incertos', public.tem_sugestao(rid))
    where id = rid;
    n := n + 1;
  end loop;
  update public.importacoes set status = 'concluida', receitas_geradas = n, erro = null where id = imp;
  return n;
end $$;

-- Aprovação: recusa enquanto houver ingrediente só sugerido.
create or replace function public.aprovar_receita(alvo int) returns int
language plpgsql security definer set search_path = '' as $$
declare r public.receitas;
begin
  perform public.exigir_moderador();
  select * into r from public.receitas where id = alvo and status = 'pendente' for update;
  if not found then raise exception 'nao_pendente'; end if;
  if public.tem_sugestao(alvo) then raise exception 'ingredientes_sugeridos'; end if;
  if r.revisao_de is null then
    update public.receitas set status = 'aprovada', aprovado_por = auth.uid(), revisado_em = now(), motivo_rejeicao = null
    where id = alvo;
    return alvo;
  end if;
  if not exists (select 1 from public.receitas o where o.id = r.revisao_de
      and o.autor_id is not distinct from r.autor_id and r.autor_id is not null) then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  update public.receitas o set
    titulo = r.titulo, nome_original = r.nome_original, descricao = r.descricao, pais_id = r.pais_id,
    regiao_id = r.regiao_id, tipo = r.tipo, categoria = r.categoria, porcoes = r.porcoes,
    tempo_preparo_min = r.tempo_preparo_min, tempo_cozimento_min = r.tempo_cozimento_min,
    dificuldade = r.dificuldade, passos = r.passos, dicas = r.dicas,
    prato_id = coalesce(r.prato_id, o.prato_id), imagem = coalesce(r.imagem, o.imagem),
    aprovado_por = auth.uid(), revisado_em = now()
  where o.id = r.revisao_de;
  delete from public.receita_ingredientes where receita_id = r.revisao_de;
  update public.receita_ingredientes set receita_id = r.revisao_de where receita_id = alvo;
  delete from public.receitas where id = alvo;
  return r.revisao_de;
end $$;

create or replace function public.contar_lote(lote int default null) returns int
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  return (select count(*) from public.receitas r
    where r.status = 'pendente' and r.campos_incertos = '{}' and r.origem = 'livro' and r.revisao_de is null
      and (lote is null or r.lote_id = lote) and not public.tem_sugestao(r.id));
end $$;

create or replace function public.aprovar_lote(lote int default null) returns int
language plpgsql security definer set search_path = '' as $$
declare rid int; n int := 0;
begin
  perform public.exigir_moderador();
  for rid in select r.id from public.receitas r
      where r.status = 'pendente' and r.campos_incertos = '{}' and r.origem = 'livro' and r.revisao_de is null
        and (lote is null or r.lote_id = lote) and not public.tem_sugestao(r.id) order by r.id loop
    perform public.aprovar_receita(rid);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Liga uma sugestão a um ingrediente existente ou cria um novo com o nome sugerido.
create function public.resolver_sugestao(linha int, ingrediente int default null, criar boolean default false) returns int
language plpgsql security definer set search_path = '' as $$
declare
  l public.receita_ingredientes;
  ing int := ingrediente;
begin
  perform public.exigir_moderador();
  select * into l from public.receita_ingredientes where id = linha and nome_sugerido is not null for update;
  if not found then raise exception 'sugestao_invalida'; end if;
  if criar then
    select id into ing from public.ingredientes where lower(nome) = lower(trim(l.nome_sugerido));
    if ing is null then
      insert into public.ingredientes (nome, categoria) values (lower(trim(l.nome_sugerido)), 'outros') returning id into ing;
    end if;
  elsif ing is null or not exists (select 1 from public.ingredientes where id = ing) then
    raise exception 'sugestao_invalida';
  end if;
  update public.receita_ingredientes set ingrediente_id = ing, nome_sugerido = null where id = linha;
  if not public.tem_sugestao(l.receita_id) then
    update public.receitas set campos_incertos = array_remove(campos_incertos, 'ingredientes') where id = l.receita_id;
  end if;
  return ing;
end $$;

create function public.descartar_imagem_sugerida(alvo int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  update public.receitas set imagem_sugerida = null where id = alvo;
end $$;

create function public.definir_livro_bloqueado(livro text, bloquear boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eh_admin() then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if length(trim(coalesce(livro, ''))) = 0 then raise exception 'livro_obrigatorio'; end if;
  if bloquear then
    insert into public.livros_bloqueados (livro, criado_por) values (trim(livro), auth.uid()) on conflict do nothing;
  else
    delete from public.livros_bloqueados where livros_bloqueados.livro = trim(definir_livro_bloqueado.livro);
  end if;
end $$;

revoke all on function public.gravar_importacao(int, jsonb), public.resolver_sugestao(int, int, boolean),
  public.descartar_imagem_sugerida(int), public.definir_livro_bloqueado(text, boolean), public.tem_sugestao(int),
  public.filtrar_incertos(jsonb, boolean) from public, anon;
revoke all on function public.gravar_importacao(int, jsonb), public.tem_sugestao(int) from authenticated;
grant execute on function public.gravar_importacao(int, jsonb) to service_role;
grant execute on function public.resolver_sugestao(int, int, boolean), public.descartar_imagem_sugerida(int),
  public.definir_livro_bloqueado(text, boolean) to authenticated;

-- ===== Storage: scans (páginas dos livros) — privado; o importador grava com a service role. =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('scans', 'scans', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;
create policy "scans: moderação lê" on storage.objects for select
  using (bucket_id = 'scans' and public.eh_moderador());

-- ===== Slug sem corrida: o importador grava páginas em paralelo, e duas receitas com o mesmo título
-- escolhiam o mesmo slug (cada transação ainda não via a outra). A trava por tabela+texto dura até o fim
-- da transação; a segunda espera a primeira terminar e então enxerga o slug já usado. =====
create or replace function public.gerar_slug(texto text, tabela regclass) returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  base text := trim(both '-' from regexp_replace(lower(public.imutavel_unaccent(coalesce(texto, ''))), '[^a-z0-9]+', '-', 'g'));
  candidato text;
  n int := 1;
  existe boolean;
begin
  if base = '' then base := 'item'; end if;
  perform pg_advisory_xact_lock(hashtext(tabela::text || ':' || base));
  candidato := base;
  loop
    execute format('select exists(select 1 from %s where slug = $1)', tabela) into existe using candidato;
    exit when not existe;
    n := n + 1;
    candidato := base || '-' || n;
  end loop;
  return candidato;
end $$;
revoke all on function public.gerar_slug(text, regclass) from public, anon, authenticated;

-- ===== Limite da câmera atômico: contar e registrar juntos, com trava por usuário (pedidos simultâneos
-- não passam todos pela contagem antes de algum registrar). O registro direto na tabela fica fechado. =====
create function public.registrar_extracao_camera(limite int) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem_login' using errcode = '42501'; end if;
  if public.eh_bloqueado() then raise exception 'bloqueado'; end if;
  perform pg_advisory_xact_lock(hashtext('camera:' || uid::text));
  if (select count(*) from public.extracoes_camera
      where usuario_id = uid and criado_em > now() - interval '24 hours') >= greatest(1, least(limite, 1000)) then
    raise exception 'limite_extracoes';
  end if;
  insert into public.extracoes_camera (usuario_id) values (uid);
end $$;
revoke all on function public.registrar_extracao_camera(int) from public, anon;
grant execute on function public.registrar_extracao_camera(int) to authenticated;
drop policy "registra a própria" on public.extracoes_camera;
revoke insert on public.extracoes_camera from authenticated;

-- ===== Nova tentativa de uma página substitui a anterior que terminou em erro
-- o painel não mostra para sempre um erro que já foi resolvido. =====
create function public.substituir_tentativa_anterior() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.importacoes where hash = new.hash and id <> new.id and status = 'erro';
  return new;
end $$;
revoke all on function public.substituir_tentativa_anterior() from public, anon, authenticated;
create trigger importacoes_substitui after insert on public.importacoes
  for each row execute function public.substituir_tentativa_anterior();
