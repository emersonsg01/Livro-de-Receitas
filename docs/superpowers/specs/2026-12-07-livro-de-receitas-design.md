# Livro de Receitas — Documento de Design

Data: 2026-12-07 · Status: pronto para aprovação

## 1. Intenção e o porquê

Um app de receitas para navegador (celular e computador), aberto ao público. Ele deve
reunir **milhares de receitas**, com foco em mostrar **o mesmo prato nas suas várias
versões ao redor do mundo** (regionais e continentais). Exemplo: "arroz com frango" na
versão brasileira, a paella espanhola e o biryani indiano.

O diferencial é a **busca por ingredientes**: a pessoa marca o que tem em casa e o app
mostra o que dá para fazer. O acervo cresce por três caminhos: páginas escaneadas de
livros (em lote), fotos tiradas pela câmera do app e o formulário "Adicionar receita".
Uma IA lê as imagens e transforma cada página em uma receita estruturada.

## 2. Objetivos

1. Busca por ingredientes, com filtros combináveis por nome, país, região/continente,
   doce/salgado e categoria.
2. Página de **prato-mãe** com todas as variações, organizadas por continente e país.
3. Importação **em lote** das imagens da pasta `receitas-escaneadas/` com extração por IA.
4. **Câmera no app**: fotografar uma página e receber a receita digitalizada, já
   preenchida no formulário para conferência.
5. Formulário **Adicionar receita** para os usuários.
6. Usuários publicam **fotos dos pratos que prepararam**, ligadas à receita.
7. Login por **Google, Meta (Facebook) ou e-mail/senha**.
8. **Moderação**: todo conteúdo enviado (receitas, fotos e extrações da IA) entra como
   *pendente* e só fica público depois de aprovado no painel administrativo.
9. Interface **premium e moderna**, com paleta que remete à culinária e com texturas e
   efeitos sutis.

## 3. Não-objetivos (fora da v1)

- Apps nativos nas lojas (Play Store/App Store). O app web pode ser "instalado" na tela
  inicial (PWA), e uma versão nativa fica para o futuro.
- Funcionamento offline, lista de compras, informação nutricional e planejador de cardápio.
- Curtidas, comentários, seguidores e mensagens entre usuários. Na v1 o lado social se
  resume às fotos dos pratos.
- Interface em vários idiomas. A v1 é toda em português.

## 4. Anti-objetivos (seria um fracasso mesmo funcionando)

- Conteúdo não revisado aparecer para o público.
- A IA **inventar** quantidades ou passos que não estão na página sem avisar. Campos
  incertos têm que ser marcados para o revisor.
- A busca por ingredientes ficar lenta ou trazer resultados irrelevantes quando o acervo
  passar de milhares de receitas.
- O mesmo ingrediente aparecer duplicado com nomes diferentes ("aipim", "mandioca",
  "macaxeira") e quebrar a busca.
- Visual genérico, com cara de "template".

## 5. Restrições

- Plataforma: **navegador** (responsivo, mobile-first), instalável como PWA.
- Custo inicial perto de zero (planos gratuitos). A IA é paga por imagem processada.
- A chave da API de IA fica **só no servidor**, nunca no navegador.
- Conta de administrador inicial: `emerson_souza.goncalves@outlook.com` com senha
  provisória definida no seed. O sistema **obriga a troca da senha no primeiro acesso**,
  e a troca também fica disponível depois, no perfil.
- Todas as páginas levam no rodapé a assinatura **"Tesseract Studio / Emerson de Souza
  Gonçalves"**, com link para https://portifolio-henna-omega.vercel.app/ (abre em nova
  aba). O README tem uma seção "Autoria" com o mesmo link.

## 6. Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A ✅** | **Next.js + Supabase (PostgreSQL, Auth, Storage) + Claude (visão) + Vercel** | Login Google/Meta/e-mail pronto; PostgreSQL ideal para "receitas que usam só estes ingredientes" e busca tolerante a erro de digitação; armazenamento de fotos incluso; planos gratuitos | Depende de dois serviços externos. Como é PostgreSQL padrão, a migração continua possível |
| B | Next.js + Firebase | Login e fotos fáceis | O banco é fraco para filtrar por vários ingredientes e para busca por texto; exigiria um serviço de busca pago à parte |
| C | Infra própria (VPS, Postgres, Auth.js, S3) | Controle total | Muita manutenção (servidor, backups, e-mail, segurança) antes de ter usuários |

**Escolhida: A** (decisão do usuário), porque entrega melhor o recurso central (busca por
ingredientes) com o menor número de peças para manter.

## 7. Decisões do usuário

- App para navegador por enquanto.
- Público aberto, com cadastro de usuários.
- Login por Google, Meta ou e-mail. Campos do cadastro: **nome, sobrenome, data de
  nascimento, país, estado e cidade**.
- Moderação com painel administrativo, onde o admin pode nomear moderadores.
- Pasta `receitas-escaneadas/` no projeto para as imagens dos livros (já criada).
- Câmera no app para fotografar e digitalizar receitas.
- Extração "inteligente" por IA.
- Usuários enviam fotos dos pratos preparados.
- Formulário "Adicionar receita": nome, ingredientes, modo de preparo, tipo etc.
- Visual premium, com paleta culinária, texturas e efeitos.

## 8. Desenho da solução

### 8.1 Modelo de dados (PostgreSQL / Supabase)

- **profiles**: `user_id`, `nome`, `sobrenome`, `data_nascimento`, `pais`, `estado`,
  `cidade`, `papel` (`usuario` | `moderador` | `admin`), `precisa_trocar_senha`,
  `foto_perfil`, `tema`, `aparencia`, `aceite_termos_em`, `criado_em`.
- **continentes**, **paises** (`continente_id`, código ISO), **regioes** (`pais_id`;
  região dentro do país, ex.: Nordeste, Andaluzia). São tabelas de referência fixas,
  carregadas antes da primeira importação. A IA escolhe valores dessas listas e não
  escreve texto livre.
- **pratos** (prato-mãe): `id`, `nome`, `slug`, `descricao`, `imagem_capa`.
- **receitas** (cada variação): `id`, `prato_id` (opcional até o revisor ligar),
  `titulo`, `nome_original` (no idioma de origem), `pais_id`, `regiao_id` (opcional),
  `tipo` (`doce` | `salgado`), `categoria` (entrada, prato principal, sobremesa, bebida,
  pão, molho…), `porcoes`, `tempo_preparo_min`, `tempo_cozimento_min`, `dificuldade`,
  `passos` (lista ordenada), `dicas`, `imagem`, `status` (`pendente` | `aprovada` |
  `rejeitada`), `origem` (`livro` | `camera` | `usuario`), `fonte` (livro/página ou
  autor), `imagem_original` (o scan), `campos_incertos` (marcados pela IA), `autor_id`,
  `aprovado_por`, `revisao_de` (aponta para a receita publicada quando este registro é
  uma edição aguardando revisão), `lote_id`, `criado_em`. O continente vem do país.
- **ingredientes** (canônicos): `id`, `nome`, `sinonimos[]`, `pai_id` (família: "peito
  de frango" → "frango", "parmesão" → "queijo"), `basico` (sal, água, óleo… ignorados
  na busca por padrão), `categoria` (hortifrúti, carnes, laticínios…).
- **receita_ingredientes**: `receita_id`, `ingrediente_id`, `quantidade`, `unidade`,
  `observacao` ("picada"), `opcional`, `texto_original`.
- **fotos_pratos**: `id`, `receita_id`, `usuario_id`, `imagem`, `legenda`, `status`,
  `criado_em`.
- **lotes**: `id`, `livro` (nome da subpasta), `criado_em`. Um lote é uma execução da
  importação de um livro.
- **importacoes**: `id`, `lote_id`, `arquivo`, `pagina`, `hash`, `status`,
  `receitas_geradas`, `erro`, `criado_em`. Evita processar o mesmo arquivo duas vezes.

As regras de acesso ficam no banco (Row Level Security): o público só lê o que está
`aprovada`, cada usuário vê os próprios envios pendentes e moderadores e admin veem tudo.

**Armazenamento (Supabase Storage):** bucket **privado** `scans` para as páginas dos
livros, que só admin e moderadores acessam; bucket público `fotos` para fotos de pratos
aprovadas e imagens de receitas.

**Edição de receita já aprovada:** o autor pode editar. A edição cria um registro
`pendente` com `revisao_de` apontando para a original, e a versão publicada continua no
ar até a edição ser aprovada. Quando isso acontece, a edição substitui a original.

### 8.2 Busca

- **Por ingredientes**: o usuário escolhe ingredientes num seletor com
  autocompletar. A busca reconhece sinônimos. Os resultados são ordenados pela
  **porcentagem de ingredientes que a pessoa já tem**, e cada receita mostra o que falta.
  Um controle permite escolher entre "só o que eu tenho" e "faltando até N
  ingredientes". Ingredientes básicos (sal, água, óleo, pimenta-do-reino) não contam
  como faltando, e isso pode ser desligado. Ingredientes **opcionais** também não contam
  como faltando.
- **Família de ingredientes**: quem marca um ingrediente "pai" encontra as receitas que
  usam os "filhos" (marcar "frango" encontra "peito de frango"). O contrário não vale:
  marcar "peito de frango" não satisfaz uma receita que pede "frango inteiro".
- **Filtros combináveis**: nome (busca tolerante a erro de digitação), país,
  região/continente, doce/salgado, categoria, tempo e dificuldade.
- **Prato-mãe**: página com mapa ou lista das variações por continente e país.

### 8.3 Extração inteligente (IA de visão)

- Modelo Claude com visão, chamado do servidor. Ele recebe a imagem e devolve um JSON
  estruturado: título, nome original, país/região prováveis, tipo, categoria, porções,
  tempos, ingredientes (quantidade, unidade, nome, observação) e passos.
- O modelo **não completa** o que não está legível. Ele marca os campos em
  `campos_incertos`.
- Uma página com várias receitas gera várias receitas.
- Se o texto estiver em outro idioma, a IA traduz para português e guarda o nome original.
- **Direitos autorais (receitas de livros):** a lista de ingredientes e as quantidades
  são extraídas fielmente, mas o **modo de preparo e as dicas são reescritos pela IA com
  palavras próprias**, sem copiar frases do livro. A receita publicada mostra a fonte
  ("Adaptado de *Nome do Livro*, p. X"). A imagem escaneada **nunca** fica pública: ela
  vai para o bucket privado e só aparece no painel de moderação. O admin pode marcar um
  livro como "não importar".
- **Foto do prato:** se a página tiver uma foto do prato, a IA indica onde ela está e o
  sistema recorta essa área como imagem da receita, sujeita à aprovação. Sem foto, a
  receita usa uma **ilustração padrão da categoria** (no estilo do tema), substituída
  quando alguém envia uma foto real que é aprovada.
- **Receita em duas páginas:** as imagens de uma subpasta são processadas em ordem
  (nome do arquivo). Se a IA indicar que a receita continua na próxima página, as duas
  imagens são enviadas juntas. O painel também permite juntar manualmente duas receitas
  pendentes.
- Cada ingrediente é ligado ao canônico (por sinônimo). Quando não existe, a IA sugere
  um novo, que o revisor confirma. A IA também sugere o prato-mãe.
- **Lote**: um script de linha de comando (`npm run importar`) varre
  `receitas-escaneadas/` (JPG, PNG, HEIC, PDF) e pula os arquivos já importados (pelo
  hash). As receitas extraídas são gravadas como `pendente`, e o script mostra um
  relatório no fim, com custo estimado. O importador processa poucas imagens em paralelo,
  respeita o limite de requisições da API, pode ser **interrompido e retomado** sem
  repetir trabalho e tem a opção `--simular` (estima custo e número de páginas sem
  chamar a IA). O volume inicial ainda é desconhecido, então o desenho precisa funcionar
  bem de centenas a milhares de páginas.
- **Câmera**: no celular, abre a câmera traseira pelo navegador. A foto vai para o
  servidor, que extrai a receita e devolve o formulário **já preenchido** para o usuário
  conferir e enviar (entra como `pendente`). Para controlar o custo, há um limite diário
  de extrações por usuário.

### 8.4 Contas e login

- Supabase Auth com Google, Facebook (Meta) e e-mail/senha (com confirmação por e-mail
  e recuperação de senha).
- No primeiro login, por qualquer método, o usuário precisa **completar o perfil**
  (nome, sobrenome, data de nascimento, país, estado e cidade). País, estado e cidade
  são listas encadeadas.
- Admin criado por seed, com `precisa_trocar_senha = true`. Enquanto a senha não for
  trocada, todas as telas redirecionam para a troca.
- **Idade mínima de 13 anos.** No cadastro, uma data de nascimento abaixo disso bloqueia
  a criação da conta, com uma mensagem gentil.
- **LGPD e Meta:** aceite obrigatório dos Termos de Uso e da Política de Privacidade no
  cadastro (`aceite_termos_em`). As páginas públicas `/termos` e `/privacidade` existem
  (o login da Meta exige a política publicada). O usuário pode **excluir a própria conta**
  pelo perfil: os dados pessoais são apagados, e as receitas aprovadas que ele enviou
  continuam no ar como "autor removido". Também existe a URL de exclusão de dados exigida
  pela Meta.

### 8.5 Painel administrativo

- Fila de pendentes (receitas e fotos). Ao lado da receita extraída, o revisor vê a
  **imagem original**, com os campos incertos destacados.
- Ações: editar, aprovar, rejeitar (com motivo), ligar a um prato-mãe ou criar um novo,
  juntar duas receitas pendentes, mesclar ingredientes duplicados, gerenciar sinônimos e
  famílias de ingredientes.
- **Aprovação em lote:** filtrar por lote/livro e "aprovar todas as receitas sem campos
  incertos" de uma vez (com confirmação mostrando a quantidade). As receitas com campos
  incertos continuam na fila individual. A fila pode ser ordenada por "menos incertezas
  primeiro".
- Acompanhamento das importações em lote.
- Gestão de usuários: promover a moderador, rebaixar e bloquear.

### 8.6 Telas principais

Início (destaques e busca por ingredientes) · Resultados com filtros · Página da
receita (ingredientes, passos, fotos de quem fez, botão "Eu fiz! enviar foto") ·
Página do prato-mãe (variações pelo mundo) · Adicionar receita (formulário ou câmera) ·
Perfil (meus envios e status, trocar senha, tema, excluir conta) · Login/Cadastro ·
Termos e Privacidade · Painel admin.

### 8.7 Identidade visual (decidida a partir do esboço)

Referência visual: `docs/mockups/esboco-interface.html`.

- **3 temas que o usuário escolhe**, cada um com modo claro e escuro (6 combinações):
  - **Terracota & Azeite** (padrão): terracota, verde-oliva, açafrão e fundo creme.
  - **Ervas Frescas**: verde-horta, tomate e mostarda.
  - **Açafrão & Páprica**: páprica, açafrão e verde-cardamomo.
- **Aparência**: Claro, Escuro ou Automático (segue o aparelho). Automático é o padrão.
  Um botão de sol/lua no topo alterna rápido entre claro e escuro, e o menu de tema
  (botão colorido no topo) tem as três opções de aparência.
- A escolha fica salva no navegador e, para quem está logado, também no perfil
  (`profiles.tema`, `profiles.aparencia`), para valer em qualquer aparelho.
- Os temas são implementados como conjuntos de variáveis CSS (tokens). Todos os
  componentes usam só os tokens, nunca cores fixas. Um tema novo é só um novo conjunto
  de tokens.
- **Texturas**: grão de papel (claro) ou ferro fundido (escuro) no fundo; trama de linho
  nos cartões e painéis; padrão de utensílios desenhados no topo da página inicial;
  ficha de papel com fita na lista de ingredientes; grão de foto nas imagens; onda
  desenhada à mão sob os títulos.
- **Efeitos**: vapor no prato do topo, manchas de cor em movimento lento, parallax dos
  ingredientes, cartões com inclinação 3D e reflexo, elementos que aparecem ao rolar,
  brilho que passa nos botões, transição circular ao trocar tema ou modo, laser de
  leitura na câmera e campos incertos pulsando.
- Tipografia: Fraunces (serifa) nos títulos e Inter nos textos. Fotos grandes como
  protagonistas.
- Contraste mínimo WCAG AA em todos os 6 temas. Com `prefers-reduced-motion`, todas as
  animações ficam desligadas.

**Verificação de contraste (Fase 1, 7/12/2026):** axe-core (`color-contrast`, WCAG AA) em `/`, `/entrar` e `/cadastro` nos 6 temas (3 paletas × claro/escuro) — zero violações. Nenhum token mudou; o rodapé ganhou fundo sólido `var(--bg)` para que a textura e o fundo da página não reduzam o contraste do texto discreto. Teste: `tests/e2e/qualidade.spec.ts`.

### 8.8 Infra

Next.js (App Router, TypeScript) na Vercel · Supabase (Postgres, Auth, Storage) ·
API da Anthropic (Claude) com chave em variável de ambiente no servidor · Imagens
redimensionadas e comprimidas no envio.

## 9. Deixado para quem for construir

Bibliotecas de UI e de formulários, estrutura de pastas, estratégia de testes, formato
exato do prompt de extração, fonte das listas de país/estado/cidade, valor do limite
diário da câmera e lista inicial de ingredientes básicos e sinônimos.

## 10. Decisões tomadas após a revisão

Aprovadas pelo usuário (sugestões adotadas):
1. Direitos autorais: modo de preparo reescrito pela IA, fonte citada, scan só para o
   admin e opção de não importar um livro (8.3).
2. Volume inicial desconhecido: importador em lotes, retomável, com estimativa de custo
   (8.3).
3. Aprovação em lote das receitas sem campos incertos (8.5).
4. Fotos: recorte da página quando houver, senão ilustração padrão até uma foto real
   ser aprovada (8.3).
5. Idade mínima de 13 anos, aceite de termos, política de privacidade e exclusão de
   conta (8.4).

Decisões do construtor, que o usuário pode revisar:
- Família de ingredientes (pai/filho) e opcionais não contando como faltando (8.2).
- Edição de receita aprovada volta para revisão, com a versão antiga no ar (8.1).
- Receita em duas páginas: junção automática por ordem de arquivo e junção manual no
  painel (8.3).
- "Região" é uma região dentro do país, escolhida de tabelas fixas (8.1).

## 11. Autoria

Desenvolvido por [Tesseract Studio / Emerson de Souza Gonçalves](https://portifolio-henna-omega.vercel.app/).
