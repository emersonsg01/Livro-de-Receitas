create type public.papel_usuario as enum ('usuario', 'moderador', 'admin');
create type public.tema_app as enum ('terracota', 'ervas', 'especiarias');
create type public.aparencia_app as enum ('claro', 'escuro', 'auto');

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  sobrenome text,
  data_nascimento date,
  pais_codigo char(2) references public.paises(codigo),
  estado text,
  cidade text,
  papel public.papel_usuario not null default 'usuario',
  precisa_trocar_senha boolean not null default false,
  foto_perfil text,
  tema public.tema_app not null default 'terracota',
  aparencia public.aparencia_app not null default 'auto',
  aceite_termos_em timestamptz,
  criado_em timestamptz not null default now()
);

-- 13 anos completos: nasc <= hoje - 13 anos (29/02 vira 01/03 automaticamente).
create function public.tem_idade_minima(nasc date, hoje date default current_date)
returns boolean language sql immutable as $$
  select nasc <= (hoje - interval '13 years')::date
$$;

create function public.perfil_completo(p public.profiles)
returns boolean language sql stable as $$
  select p.nome is not null and length(trim(p.nome)) > 0
     and p.sobrenome is not null and length(trim(p.sobrenome)) > 0
     and p.data_nascimento is not null
     and p.pais_codigo is not null
     and p.estado is not null and length(trim(p.estado)) > 0
     and p.cidade is not null and length(trim(p.cidade)) > 0
     and p.aceite_termos_em is not null
$$;

create function public.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid() and papel = 'admin')
$$;

create function public.eh_moderador() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where user_id = auth.uid() and papel in ('moderador', 'admin'))
$$;

-- Cria o perfil quando um usuário é criado (qualquer método de login).
create function public.ao_criar_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  aceite text := new.raw_user_meta_data ->> 'aceite_termos_em';
begin
  insert into public.profiles (user_id, aceite_termos_em)
  values (new.id, case when aceite is not null then aceite::timestamptz end)
  on conflict (user_id) do nothing;
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function public.ao_criar_usuario();

-- Protege campos sensíveis e a idade mínima.
create function public.proteger_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- service_role / superusuário (scripts, migrações) pode tudo
  if coalesce(auth.role(), '') <> 'authenticated' then
    if new.data_nascimento is not null and not public.tem_idade_minima(new.data_nascimento) then
      raise exception 'idade_minima';
    end if;
    return new;
  end if;

  -- marcar_senha_trocada() liga esta flag só para a própria transação
  if new.precisa_trocar_senha is distinct from old.precisa_trocar_senha
     and new.precisa_trocar_senha = false
     and current_setting('app.trocando_senha', true) = '1'
     and new.papel is not distinct from old.papel then
    return new;
  end if;

  if (new.papel is distinct from old.papel or new.precisa_trocar_senha is distinct from old.precisa_trocar_senha)
     and not public.eh_admin() then
    raise exception 'sem_permissao';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'sem_permissao';
  end if;
  if new.data_nascimento is not null and not public.tem_idade_minima(new.data_nascimento) then
    raise exception 'idade_minima';
  end if;
  return new;
end $$;

create trigger proteger_profiles before update on public.profiles
  for each row execute function public.proteger_profiles();


create function public.marcar_senha_trocada() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('app.trocando_senha', '1', true);
  update public.profiles set precisa_trocar_senha = false where user_id = auth.uid();
  perform set_config('app.trocando_senha', '', true);
end $$;

alter table public.profiles enable row level security;

create policy "dono lê o próprio perfil" on public.profiles for select
  using (user_id = auth.uid() or public.eh_moderador());
create policy "dono atualiza o próprio perfil" on public.profiles for update
  using (user_id = auth.uid() or public.eh_admin())
  with check (user_id = auth.uid() or public.eh_admin());

grant select, update on public.profiles to authenticated;
grant execute on function public.marcar_senha_trocada() to authenticated;
grant execute on function public.tem_idade_minima(date, date) to anon, authenticated;
grant execute on function public.perfil_completo(public.profiles) to authenticated;
