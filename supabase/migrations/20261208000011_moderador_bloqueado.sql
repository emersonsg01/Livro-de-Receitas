-- Moderador bloqueado perde os poderes de moderação (antes só perdia o direito de enviar).
-- Admin não é afetado: definir_usuario não deixa o admin mexer em si mesmo.
create or replace function public.eh_moderador() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and (papel = 'admin' or (papel = 'moderador' and not bloqueado))
  )
$$;
