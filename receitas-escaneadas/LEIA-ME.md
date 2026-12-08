# Receitas escaneadas

Coloque aqui as páginas dos livros de receitas: **uma subpasta por livro**, com imagens
(JPG, PNG, HEIC) ou PDFs. Exemplo:

```
receitas-escaneadas/
  Cozinha Baiana/
    pagina-001.jpg
    pagina-002.jpg
  Doces da Vó/
    livro-inteiro.pdf
```

- O nome da subpasta é o nome do livro: aparece na fonte da receita ("Cozinha Baiana, p. 12").
- As páginas seguem a ordem do nome do arquivo (pagina-2 vem antes de pagina-10). Num PDF, a ordem
  é a das páginas do arquivo.
- Uma receita que continua na página seguinte é juntada numa só, então mantenha as páginas na ordem.
- Depois, rode `npm run importar` (veja "Importar livros escaneados" no README). As receitas entram
  como **pendentes**, e a moderação revisa antes de publicar.
- Rodar de novo só processa páginas novas ou que deram erro.

Os arquivos desta pasta não vão para o Git (só este LEIA-ME).
