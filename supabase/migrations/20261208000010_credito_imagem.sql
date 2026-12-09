-- Crédito da foto de capa quando ela vem de fora (ex.: Wikimedia Commons, licenças CC):
-- {"autor","licenca","licenca_url","fonte_url"}. A página da receita mostra o crédito.
alter table public.receitas add column imagem_credito jsonb;

-- Trocar a imagem sem informar novo crédito apaga o antigo: o crédito nunca fica
-- embaixo da foto de outra pessoa (ex.: foto de usuário aprovada vira capa).
create function public.receitas_limpa_credito() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.imagem is distinct from old.imagem and new.imagem_credito is not distinct from old.imagem_credito then
    new.imagem_credito := null;
  end if;
  return new;
end;
$$;
create trigger receitas_limpa_credito before update of imagem on public.receitas
  for each row execute function public.receitas_limpa_credito();
