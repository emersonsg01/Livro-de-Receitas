begin;
select plan(4);

select has_column('public', 'receitas', 'imagem_credito', 'receitas tem imagem_credito');

insert into public.receitas (titulo, tipo, categoria, status, passos)
  values ('Receita do teste de crédito', 'salgado', 'sopa', 'aprovada', array['Misture.']);
update public.receitas set imagem = 'https://exemplo.test/a.jpg',
  imagem_credito = '{"autor":"Fulana","licenca":"CC BY 4.0","licenca_url":"https://creativecommons.org/licenses/by/4.0/","fonte_url":"https://commons.wikimedia.org/wiki/File:A.jpg"}'
  where titulo = 'Receita do teste de crédito';
select is((select imagem_credito->>'autor' from public.receitas where titulo = 'Receita do teste de crédito'), 'Fulana', 'grava o crédito junto com a imagem');

update public.receitas set titulo = 'Receita do teste de crédito' where titulo = 'Receita do teste de crédito';
select is((select imagem_credito->>'autor' from public.receitas where titulo = 'Receita do teste de crédito'), 'Fulana', 'outras mudanças não mexem no crédito');

update public.receitas set imagem = 'https://exemplo.test/outra.jpg' where titulo = 'Receita do teste de crédito';
select is((select imagem_credito from public.receitas where titulo = 'Receita do teste de crédito'), null, 'trocar a imagem sem novo crédito apaga o crédito antigo');

select * from finish();
rollback;
