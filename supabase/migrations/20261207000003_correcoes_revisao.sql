-- Correções da revisão da Fase 1.

-- 1) "Hoje" da idade mínima num fuso de referência fixo (o mesmo do app: America/Sao_Paulo),
--    para o resultado não depender do fuso do servidor.
create function public.hoje_referencia() returns date
language sql stable
set search_path = ''
as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
grant execute on function public.hoje_referencia() to anon, authenticated;

create or replace function public.tem_idade_minima(nasc date, hoje date default public.hoje_referencia())
returns boolean language sql stable as $$
  select nasc <= (hoje - interval '13 years')::date
$$;

-- 2) A troca obrigatória só é desligada pelo servidor (service role), logo depois de a
--    senha ser trocada de fato. Um usuário não pode mais chamar a RPC para pulá-la.
revoke execute on function public.marcar_senha_trocada() from public, anon, authenticated;
