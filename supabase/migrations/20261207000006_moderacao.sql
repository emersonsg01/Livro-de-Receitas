-- Fase 3: envio de receitas e fotos, revisão de receitas aprovadas e painel de moderação.

alter table public.profiles add column bloqueado boolean not null default false;
alter table public.receitas add column motivo_rejeicao text, add column revisado_em timestamptz;
alter table public.fotos_pratos add column motivo_rejeicao text;

-- Uma edição pendente por receita publicada.
create unique index receitas_uma_revisao_por_original on public.receitas(revisao_de) where status = 'pendente';
create index receitas_status_lote_idx on public.receitas(status, lote_id);
create index fotos_pratos_status_idx on public.fotos_pratos(status);

-- proteger_profiles: agora também protege "bloqueado".
create or replace function public.proteger_profiles() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'authenticated' then
    if new.data_nascimento is not null and not public.tem_idade_minima(new.data_nascimento) then
      raise exception 'idade_minima';
    end if;
    return new;
  end if;

  if new.precisa_trocar_senha is distinct from old.precisa_trocar_senha
     and new.precisa_trocar_senha = false
     and current_setting('app.trocando_senha', true) = '1'
     and new.papel is not distinct from old.papel
     and new.bloqueado is not distinct from old.bloqueado then
    return new;
  end if;

  if (new.papel is distinct from old.papel
      or new.precisa_trocar_senha is distinct from old.precisa_trocar_senha
      or new.bloqueado is distinct from old.bloqueado)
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

create function public.eh_bloqueado() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select bloqueado from public.profiles where user_id = auth.uid()), false)
$$;

-- RLS: envios de bloqueados são recusados; revisão só da própria receita aprovada.
drop policy "autor envia pendente" on public.receitas;
create policy "autor envia pendente" on public.receitas for insert to authenticated
  with check (
    autor_id = auth.uid() and status = 'pendente' and aprovado_por is null and not public.eh_bloqueado()
    and (revisao_de is null or exists (select 1 from public.receitas o
      where o.id = revisao_de and o.autor_id = auth.uid() and o.status = 'aprovada')));
create policy "autor corrige a própria pendente" on public.receitas for update to authenticated
  using (autor_id = auth.uid() and status = 'pendente')
  with check (autor_id = auth.uid() and status = 'pendente' and aprovado_por is null);
create policy "autor apaga a própria pendente" on public.receitas for delete to authenticated
  using (autor_id = auth.uid() and status = 'pendente');

drop policy "usuário envia pendente" on public.fotos_pratos;
create policy "usuário envia pendente" on public.fotos_pratos for insert to authenticated
  with check (usuario_id = auth.uid() and status = 'pendente' and not public.eh_bloqueado()
    and exists (select 1 from public.receitas r where r.id = receita_id and r.status = 'aprovada'));

-- ===== Funções =====

create function public.exigir_moderador() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.eh_moderador() then raise exception 'sem_permissao' using errcode = '42501'; end if;
end $$;

-- Substitui os ingredientes da receita pelos de `itens` (jsonb array), na ordem.
create function public.gravar_ingredientes(rid int, itens jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.receita_ingredientes where receita_id = rid;
  insert into public.receita_ingredientes (receita_id, ingrediente_id, ordem, quantidade, unidade, observacao, opcional)
  select rid, (e->>'ingrediente_id')::int, n::int, nullif(e->>'quantidade', '')::numeric,
    nullif(trim(e->>'unidade'), ''), nullif(trim(e->>'observacao'), ''), coalesce((e->>'opcional')::boolean, false)
  from jsonb_array_elements(coalesce(itens, '[]'::jsonb)) with ordinality as x(e, n);
end $$;

-- Campos de conteúdo de `dados` aplicados sobre a receita `rid`.
create function public.aplicar_conteudo(rid int, dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.receitas set
    titulo = trim(dados->>'titulo'),
    nome_original = nullif(trim(dados->>'nome_original'), ''),
    descricao = nullif(trim(dados->>'descricao'), ''),
    pais_id = (select p.id from public.paises p where p.codigo = upper(dados->>'pais_codigo')),
    tipo = (dados->>'tipo')::public.tipo_receita,
    categoria = (dados->>'categoria')::public.categoria_receita,
    porcoes = nullif(dados->>'porcoes', '')::int,
    tempo_preparo_min = nullif(dados->>'tempo_preparo_min', '')::int,
    tempo_cozimento_min = nullif(dados->>'tempo_cozimento_min', '')::int,
    dificuldade = nullif(dados->>'dificuldade', '')::public.dificuldade_receita,
    passos = coalesce(array(select jsonb_array_elements_text(dados->'passos')), '{}'),
    dicas = nullif(trim(dados->>'dicas'), ''),
    prato_id = (select pr.id from public.pratos pr where pr.id = nullif(dados->>'prato_id', '')::int and pr.status = 'aprovada')
  where id = rid;
  perform public.gravar_ingredientes(rid, dados->'ingredientes');
end $$;

create function public.enviar_receita(dados jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  rev int := nullif(dados->>'revisao_de', '')::int;
  rid int;
begin
  if uid is null then raise exception 'sem_login' using errcode = '42501'; end if;
  if public.eh_bloqueado() then raise exception 'bloqueado'; end if;
  if rev is not null and not exists (select 1 from public.receitas
      where id = rev and autor_id = uid and status = 'aprovada') then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  insert into public.receitas (titulo, tipo, categoria, autor_id, status, origem, revisao_de)
  values (trim(dados->>'titulo'), (dados->>'tipo')::public.tipo_receita, (dados->>'categoria')::public.categoria_receita,
    uid, 'pendente', 'usuario', rev)
  returning id into rid;
  perform public.aplicar_conteudo(rid, dados);
  return rid;
end $$;

create function public.salvar_receita_moderacao(alvo int, dados jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  if not exists (select 1 from public.receitas where id = alvo) then raise exception 'nao_encontrada'; end if;
  perform public.aplicar_conteudo(alvo, dados);
end $$;

create function public.aprovar_receita(alvo int) returns int
language plpgsql security definer set search_path = '' as $$
declare r public.receitas;
begin
  perform public.exigir_moderador();
  select * into r from public.receitas where id = alvo and status = 'pendente' for update;
  if not found then raise exception 'nao_pendente'; end if;
  if r.revisao_de is null then
    update public.receitas set status = 'aprovada', aprovado_por = auth.uid(), revisado_em = now(), motivo_rejeicao = null
    where id = alvo;
    return alvo;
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

create function public.rejeitar_receita(alvo int, motivo text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  if length(trim(coalesce(motivo, ''))) not between 3 and 500 then raise exception 'motivo_obrigatorio'; end if;
  update public.receitas set status = 'rejeitada', motivo_rejeicao = trim(motivo), revisado_em = now()
  where id = alvo and status = 'pendente';
  if not found then raise exception 'nao_pendente'; end if;
end $$;

create function public.contar_lote(lote int default null) returns int
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  return (select count(*) from public.receitas
    where status = 'pendente' and campos_incertos = '{}' and (lote is null or lote_id = lote));
end $$;

create function public.aprovar_lote(lote int default null) returns int
language plpgsql security definer set search_path = '' as $$
declare rid int; n int := 0;
begin
  perform public.exigir_moderador();
  for rid in select id from public.receitas
      where status = 'pendente' and campos_incertos = '{}' and (lote is null or lote_id = lote) order by id loop
    perform public.aprovar_receita(rid);
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.juntar_receitas(principal int, outra int) returns void
language plpgsql security definer set search_path = '' as $$
declare base int;
begin
  perform public.exigir_moderador();
  if principal = outra or (select count(*) from public.receitas
      where id in (principal, outra) and status = 'pendente') <> 2 then
    raise exception 'juntar_invalido';
  end if;
  update public.receitas p set
    passos = p.passos || o.passos,
    campos_incertos = array(select distinct x from unnest(p.campos_incertos || o.campos_incertos) x order by x)
  from public.receitas o where p.id = principal and o.id = outra;
  select coalesce(max(ordem), 0) into base from public.receita_ingredientes where receita_id = principal;
  update public.receita_ingredientes ri set receita_id = principal, ordem = base + ri.ordem
  where ri.receita_id = outra and not exists (select 1 from public.receita_ingredientes x
    where x.receita_id = principal and x.ingrediente_id = ri.ingrediente_id);
  delete from public.receitas where id = outra;
end $$;

create function public.criar_prato(nome text, descricao text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare pid int;
begin
  perform public.exigir_moderador();
  if length(trim(coalesce(nome, ''))) < 3 then raise exception 'nome_obrigatorio'; end if;
  insert into public.pratos (nome, descricao, status) values (trim(nome), nullif(trim(descricao), ''), 'aprovada')
  returning id into pid;
  return pid;
end $$;

create function public.ligar_prato(alvo int, prato int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  update public.receitas set prato_id = prato where id = alvo;
end $$;

create function public.mesclar_ingredientes(manter int, remover int) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.ingredientes; r public.ingredientes;
begin
  perform public.exigir_moderador();
  select * into m from public.ingredientes where id = manter;
  select * into r from public.ingredientes where id = remover;
  if m.id is null or r.id is null or manter = remover or exists (
    with recursive desc_r as (
      select id from public.ingredientes where pai_id = remover
      union select i.id from public.ingredientes i join desc_r d on i.pai_id = d.id)
    select 1 from desc_r where id = manter) then
    raise exception 'mescla_invalida';
  end if;
  delete from public.receita_ingredientes ri where ri.ingrediente_id = remover
    and exists (select 1 from public.receita_ingredientes x where x.receita_id = ri.receita_id and x.ingrediente_id = manter);
  update public.receita_ingredientes set ingrediente_id = manter where ingrediente_id = remover;
  update public.ingredientes set pai_id = manter where pai_id = remover;
  update public.ingredientes set sinonimos = array(
    select distinct x from unnest(m.sinonimos || r.nome || r.sinonimos) x where x <> m.nome order by x)
  where id = manter;
  delete from public.ingredientes where id = remover;
end $$;

create function public.definir_usuario(alvo uuid, novo_papel public.papel_usuario, bloquear boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.eh_admin() then raise exception 'sem_permissao' using errcode = '42501'; end if;
  if alvo = auth.uid() then raise exception 'proprio_usuario'; end if;
  update public.profiles set papel = novo_papel, bloqueado = bloquear where user_id = alvo;
  if not found then raise exception 'nao_encontrado'; end if;
end $$;

create function public.listar_usuarios(q text default null, limite int default 50, deslocamento int default 0)
returns table(user_id uuid, email text, nome text, sobrenome text, papel public.papel_usuario, bloqueado boolean,
  criado_em timestamptz, envios bigint)
language plpgsql stable security definer set search_path = '' as $$
declare termo text := public.imutavel_unaccent(lower(trim(coalesce(q, ''))));
begin
  perform public.exigir_moderador();
  termo := replace(replace(replace(termo, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select p.user_id, u.email::text, p.nome, p.sobrenome, p.papel, p.bloqueado, p.criado_em,
      (select count(*) from public.receitas r where r.autor_id = p.user_id)
      + (select count(*) from public.fotos_pratos f where f.usuario_id = p.user_id)
    from public.profiles p join auth.users u on u.id = p.user_id
    where termo = '' or public.imutavel_unaccent(lower(concat_ws(' ', p.nome, p.sobrenome, u.email))) like '%' || termo || '%'
    order by p.criado_em desc
    limit greatest(1, least(coalesce(limite, 50), 200)) offset greatest(0, coalesce(deslocamento, 0));
end $$;

-- Execução: só autenticados chamam as públicas; os auxiliares não são chamáveis pela API.
revoke all on function public.eh_bloqueado(), public.exigir_moderador(), public.gravar_ingredientes(int, jsonb),
  public.aplicar_conteudo(int, jsonb), public.enviar_receita(jsonb), public.salvar_receita_moderacao(int, jsonb),
  public.aprovar_receita(int), public.rejeitar_receita(int, text), public.contar_lote(int), public.aprovar_lote(int),
  public.juntar_receitas(int, int), public.criar_prato(text, text), public.ligar_prato(int, int),
  public.mesclar_ingredientes(int, int), public.definir_usuario(uuid, public.papel_usuario, boolean),
  public.listar_usuarios(text, int, int) from public, anon;
revoke all on function public.exigir_moderador(), public.gravar_ingredientes(int, jsonb), public.aplicar_conteudo(int, jsonb)
  from authenticated;
grant execute on function public.eh_bloqueado(), public.enviar_receita(jsonb), public.salvar_receita_moderacao(int, jsonb),
  public.aprovar_receita(int), public.rejeitar_receita(int, text), public.contar_lote(int), public.aprovar_lote(int),
  public.juntar_receitas(int, int), public.criar_prato(text, text), public.ligar_prato(int, int),
  public.mesclar_ingredientes(int, int), public.definir_usuario(uuid, public.papel_usuario, boolean),
  public.listar_usuarios(text, int, int) to authenticated;

-- ===== Storage =====
-- envios: privado (fotos pendentes); fotos: público (só o que foi aprovado, copiado pelo servidor).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('envios', 'envios', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('fotos', 'fotos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "envios: dono envia na própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'envios' and (storage.foldername(name))[1] = auth.uid()::text and not public.eh_bloqueado());
create policy "envios: dono ou moderação lê" on storage.objects for select
  using (bucket_id = 'envios' and ((storage.foldername(name))[1] = auth.uid()::text or public.eh_moderador()));
create policy "envios: dono ou moderação apaga" on storage.objects for delete
  using (bucket_id = 'envios' and ((storage.foldername(name))[1] = auth.uid()::text or public.eh_moderador()));
create policy "fotos: leitura pública" on storage.objects for select using (bucket_id = 'fotos');
create policy "fotos: moderação envia" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.eh_moderador());
create policy "fotos: moderação apaga" on storage.objects for delete using (bucket_id = 'fotos' and public.eh_moderador());
