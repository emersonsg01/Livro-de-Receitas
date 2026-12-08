-- Referências geográficas: tabelas fixas usadas por perfis e (Fase 2+) receitas.
create table public.continentes (
  id smallint primary key,
  nome text not null unique
);

create table public.paises (
  id serial primary key,
  codigo char(2) not null unique,
  nome text not null,
  continente_id smallint not null references public.continentes(id)
);
create index paises_continente_idx on public.paises(continente_id);

create table public.regioes (
  id serial primary key,
  pais_id int not null references public.paises(id) on delete cascade,
  nome text not null,
  unique (pais_id, nome)
);

alter table public.continentes enable row level security;
alter table public.paises enable row level security;
alter table public.regioes enable row level security;

create policy "leitura pública" on public.continentes for select using (true);
create policy "leitura pública" on public.paises for select using (true);
create policy "leitura pública" on public.regioes for select using (true);

grant select on public.continentes, public.paises, public.regioes to anon, authenticated;
