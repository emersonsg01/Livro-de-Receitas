-- Correções da revisão final da Fase 3.

-- 1. Usuário comum não escreve direto em receitas nem em receita_ingredientes: todo envio
--    passa por enviar_receita (security definer), que fixa origem, status, slug e autor.
--    A escrita direta permitia trocar revisao_de, imagem, lote_id e campos_incertos e,
--    com uma aprovação, sobrescrever a receita publicada de outra pessoa.
drop policy "autor envia pendente" on public.receitas;
drop policy "autor corrige a própria pendente" on public.receitas;
drop policy "autor apaga a própria pendente" on public.receitas;

drop policy "autor da pendente ou moderação escreve" on public.receita_ingredientes;
create policy "moderação escreve" on public.receita_ingredientes for all to authenticated
  using (public.eh_moderador()) with check (public.eh_moderador());

-- 2. Foto "Eu fiz!": o arquivo precisa estar na pasta do próprio usuário.
drop policy "usuário envia pendente" on public.fotos_pratos;
create policy "usuário envia pendente" on public.fotos_pratos for insert to authenticated
  with check (usuario_id = auth.uid() and status = 'pendente' and not public.eh_bloqueado()
    and imagem like 'envios/' || auth.uid()::text || '/%'
    and exists (select 1 from public.receitas r where r.id = receita_id and r.status = 'aprovada'));

-- 3. Defesa em profundidade: uma edição só substitui a original se o autor for o mesmo.
create or replace function public.aprovar_receita(alvo int) returns int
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

-- 4. Aprovação em lote é para importações (livro): envios e edições de usuários sempre
--    passam pela revisão individual.
create or replace function public.contar_lote(lote int default null) returns int
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.exigir_moderador();
  return (select count(*) from public.receitas
    where status = 'pendente' and campos_incertos = '{}' and origem = 'livro' and revisao_de is null
      and (lote is null or lote_id = lote));
end $$;

create or replace function public.aprovar_lote(lote int default null) returns int
language plpgsql security definer set search_path = '' as $$
declare rid int; n int := 0;
begin
  perform public.exigir_moderador();
  for rid in select id from public.receitas
      where status = 'pendente' and campos_incertos = '{}' and origem = 'livro' and revisao_de is null
        and (lote is null or lote_id = lote) order by id loop
    perform public.aprovar_receita(rid);
    n := n + 1;
  end loop;
  return n;
end $$;
