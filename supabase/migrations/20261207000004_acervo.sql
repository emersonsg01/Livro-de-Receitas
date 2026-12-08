-- Acervo: ingredientes canônicos, pratos-mãe, receitas (variações) e fotos de quem fez.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- unaccent não é immutable; este invólucro permite índices de expressão.
create function public.imutavel_unaccent(t text) returns text
language sql immutable parallel safe strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, t) $$;

create type public.status_conteudo as enum ('pendente', 'aprovada', 'rejeitada');
create type public.tipo_receita as enum ('doce', 'salgado');
create type public.origem_receita as enum ('livro', 'camera', 'usuario');
create type public.dificuldade_receita as enum ('facil', 'media', 'dificil');
create type public.categoria_receita as enum
  ('entrada', 'prato_principal', 'acompanhamento', 'sobremesa', 'bebida', 'pao', 'molho', 'lanche', 'sopa');
create type public.categoria_ingrediente as enum
  ('hortifruti', 'carnes', 'peixes', 'laticinios', 'graos', 'temperos', 'padaria', 'bebidas', 'outros');

create table public.ingredientes (
  id serial primary key,
  nome text not null unique,
  sinonimos text[] not null default '{}',
  pai_id int references public.ingredientes(id) on delete set null,
  basico boolean not null default false,
  categoria public.categoria_ingrediente not null default 'outros',
  check (pai_id is distinct from id)
);
create index ingredientes_nome_trgm on public.ingredientes
  using gin (public.imutavel_unaccent(lower(nome)) extensions.gin_trgm_ops);
create index ingredientes_pai_idx on public.ingredientes(pai_id);

create table public.pratos (
  id serial primary key,
  nome text not null,
  slug text not null unique,
  descricao text,
  imagem_capa text,
  status public.status_conteudo not null default 'pendente',
  criado_em timestamptz not null default now()
);

create table public.receitas (
  id serial primary key,
  prato_id int references public.pratos(id) on delete set null,
  titulo text not null,
  slug text not null unique,
  nome_original text,
  descricao text,
  pais_id int references public.paises(id),
  regiao_id int references public.regioes(id),
  tipo public.tipo_receita not null,
  categoria public.categoria_receita not null,
  porcoes int check (porcoes > 0),
  tempo_preparo_min int check (tempo_preparo_min >= 0),
  tempo_cozimento_min int check (tempo_cozimento_min >= 0),
  dificuldade public.dificuldade_receita,
  passos text[] not null default '{}',
  dicas text,
  imagem text,
  status public.status_conteudo not null default 'pendente',
  origem public.origem_receita not null default 'usuario',
  fonte text,
  imagem_original text,
  campos_incertos text[] not null default '{}',
  autor_id uuid references auth.users(id) on delete set null,
  aprovado_por uuid references auth.users(id) on delete set null,
  revisao_de int references public.receitas(id) on delete cascade,
  lote_id int,
  criado_em timestamptz not null default now()
);
create index receitas_titulo_trgm on public.receitas
  using gin (public.imutavel_unaccent(lower(titulo)) extensions.gin_trgm_ops);
create index receitas_status_pais_idx on public.receitas(status, pais_id);
create index receitas_status_tipo_idx on public.receitas(status, tipo);
create index receitas_status_categoria_idx on public.receitas(status, categoria);
create index receitas_prato_idx on public.receitas(prato_id);
create index receitas_autor_idx on public.receitas(autor_id);

create table public.receita_ingredientes (
  id serial primary key,
  receita_id int not null references public.receitas(id) on delete cascade,
  ingrediente_id int not null references public.ingredientes(id),
  ordem int not null default 0,
  quantidade numeric,
  unidade text,
  observacao text,
  opcional boolean not null default false,
  texto_original text
);
create index receita_ingredientes_receita_idx on public.receita_ingredientes(receita_id);
create index receita_ingredientes_ingrediente_idx on public.receita_ingredientes(ingrediente_id);

create table public.fotos_pratos (
  id serial primary key,
  receita_id int not null references public.receitas(id) on delete cascade,
  usuario_id uuid references auth.users(id) on delete set null,
  imagem text not null,
  legenda text,
  status public.status_conteudo not null default 'pendente',
  criado_em timestamptz not null default now()
);
create index fotos_pratos_receita_idx on public.fotos_pratos(receita_id);

-- Slug a partir do texto: sem acento, minúsculas, hífens; sufixo -2, -3… se já existir.
-- security definer para enxergar também linhas que a RLS esconde de quem insere.
create function public.gerar_slug(texto text, tabela regclass) returns text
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

create function public.preencher_slug() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.slug is null or new.slug = '' then
    -- tg_argv[0] = coluna de onde vem o texto (nome em pratos, titulo em receitas)
    new.slug := public.gerar_slug(to_jsonb(new) ->> tg_argv[0], tg_relid::regclass);
  end if;
  return new;
end $$;

-- Os gatilhos precisam de slug "default" para passar no not null antes do before insert.
alter table public.pratos alter column slug set default '';
alter table public.receitas alter column slug set default '';
create trigger pratos_slug before insert on public.pratos
  for each row execute function public.preencher_slug('nome');
create trigger receitas_slug before insert on public.receitas
  for each row execute function public.preencher_slug('titulo');

-- RLS
alter table public.ingredientes enable row level security;
alter table public.pratos enable row level security;
alter table public.receitas enable row level security;
alter table public.receita_ingredientes enable row level security;
alter table public.fotos_pratos enable row level security;

create policy "leitura pública" on public.ingredientes for select using (true);
create policy "moderação escreve" on public.ingredientes for all
  using (public.eh_moderador()) with check (public.eh_moderador());

create policy "aprovados ou moderação" on public.pratos for select
  using (status = 'aprovada' or public.eh_moderador());
create policy "moderação escreve" on public.pratos for all
  using (public.eh_moderador()) with check (public.eh_moderador());

create policy "aprovadas, próprias ou moderação" on public.receitas for select
  using (status = 'aprovada' or autor_id = auth.uid() or public.eh_moderador());
create policy "autor envia pendente" on public.receitas for insert to authenticated
  with check (autor_id = auth.uid() and status = 'pendente' and aprovado_por is null);
create policy "moderação altera" on public.receitas for update
  using (public.eh_moderador()) with check (public.eh_moderador());
create policy "moderação apaga" on public.receitas for delete
  using (public.eh_moderador());

-- A subconsulta em receitas já passa pela RLS de receitas.
create policy "segue a receita" on public.receita_ingredientes for select
  using (exists (select 1 from public.receitas r where r.id = receita_id));
create policy "autor da pendente ou moderação escreve" on public.receita_ingredientes for all to authenticated
  using (public.eh_moderador() or exists (select 1 from public.receitas r
    where r.id = receita_id and r.autor_id = auth.uid() and r.status = 'pendente'))
  with check (public.eh_moderador() or exists (select 1 from public.receitas r
    where r.id = receita_id and r.autor_id = auth.uid() and r.status = 'pendente'));

create policy "aprovadas, próprias ou moderação" on public.fotos_pratos for select
  using (status = 'aprovada' or usuario_id = auth.uid() or public.eh_moderador());
create policy "usuário envia pendente" on public.fotos_pratos for insert to authenticated
  with check (usuario_id = auth.uid() and status = 'pendente');
create policy "moderação altera" on public.fotos_pratos for update
  using (public.eh_moderador()) with check (public.eh_moderador());
create policy "moderação apaga" on public.fotos_pratos for delete
  using (public.eh_moderador());

grant select on public.ingredientes, public.pratos, public.receitas,
  public.receita_ingredientes, public.fotos_pratos to anon, authenticated;
grant insert, update, delete on public.ingredientes, public.pratos, public.receitas,
  public.receita_ingredientes, public.fotos_pratos to authenticated;
grant usage on all sequences in schema public to authenticated;
