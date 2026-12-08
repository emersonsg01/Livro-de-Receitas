-- Exclusão de conta: receitas aprovadas de quem saiu continuam públicas, sem autor.
-- A marca distingue "autor removido" das receitas do acervo, que nunca tiveram autor.
alter table public.receitas add column autor_removido boolean not null default false;

-- Callback de exclusão de dados da Meta: acha o usuário pela identidade do Facebook.
-- Só a service role executa (o callback roda no servidor com ela).
create function public.usuario_por_identidade(provedor text, id_externo text) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select user_id from auth.identities where provider = provedor and provider_id = id_externo limit 1
$$;
revoke all on function public.usuario_por_identidade(text, text) from public, anon, authenticated;
grant execute on function public.usuario_por_identidade(text, text) to service_role;

-- Pedidos recebidos pelo callback. A página /exclusao-de-dados?codigo= mostra o status
-- só de códigos que existem (ninguém forja uma "confirmação" com um código inventado).
create table public.pedidos_exclusao (
  codigo text primary key check (codigo ~ '^[A-Za-z0-9]{16,64}$'),
  status text not null check (status in ('concluido', 'sem_dados')),
  criado_em timestamptz not null default now()
);
alter table public.pedidos_exclusao enable row level security;
-- Sem políticas: só a service role lê e grava.

-- Envio de arquivo exige perfil: um JWT ainda válido de quem excluiu a conta (ou está
-- excluindo) não deixa arquivos órfãos em envios/<uid>/.
drop policy "envios: dono envia na própria pasta" on storage.objects;
create policy "envios: dono envia na própria pasta" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'envios' and (storage.foldername(name))[1] = auth.uid()::text and not public.eh_bloqueado()
    and exists (select 1 from public.profiles where user_id = auth.uid())
  );
