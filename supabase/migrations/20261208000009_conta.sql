-- Exclusão de conta: receitas aprovadas de quem saiu continuam públicas, sem autor.
-- A marca distingue "autor removido" das receitas do acervo, que nunca tiveram autor.
alter table public.receitas add column autor_removido boolean not null default false;
