import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Termos de Uso" };

export default function Termos() {
  return (
    <article className="texto-legal">
      <p className="meta">Versão de 7 de dezembro de 2026</p>
      <h1 style={{ fontSize: "2.2rem", margin: ".3rem 0 0" }}>Termos de Uso</h1>
      <span className="onda" />

      <h2>1. O que é o Livro de Receitas</h2>
      <p>Um acervo de receitas do mundo todo, com as várias versões do mesmo prato, busca por ingredientes e espaço para você compartilhar receitas e fotos dos pratos que preparou.</p>

      <h2>2. Quem pode usar</h2>
      <p>Qualquer pessoa pode ler as receitas publicadas. Para criar uma conta é preciso ter <strong>pelo menos 13 anos</strong>. Ao se cadastrar, você confirma que as informações do seu perfil são verdadeiras.</p>

      <h2>3. Sua conta</h2>
      <ul>
        <li>Você é responsável por manter sua senha em segredo.</li>
        <li>Podemos suspender contas que violem estes termos (spam, conteúdo ofensivo, tentativa de fraude).</li>
        <li>Você pode excluir sua conta a qualquer momento, em <Link className="link" href="/perfil/excluir">Perfil › Excluir minha conta</Link> (veja a <Link className="link" href="/privacidade">Política de Privacidade</Link>).</li>
      </ul>

      <h2>4. Conteúdo que você envia</h2>
      <ul>
        <li>Receitas e fotos enviadas passam por <strong>moderação</strong> e só ficam públicas depois de aprovadas. Podemos editar (para corrigir erros ou padronizar) ou recusar qualquer envio.</li>
        <li>Envie apenas conteúdo que é seu ou que você tem direito de compartilhar. Não copie textos de livros ou sites palavra por palavra.</li>
        <li>Ao enviar, você nos autoriza a exibir, adaptar e divulgar o conteúdo dentro do app, de forma gratuita e por tempo indeterminado. Você continua sendo dono do que criou.</li>
        <li>Receitas aprovadas podem continuar no ar mesmo após a exclusão da sua conta, sem identificar você como autor.</li>
      </ul>

      <h2>5. Receitas adaptadas de livros</h2>
      <p>Algumas receitas são adaptadas de livros publicados. Nesses casos, o modo de preparo é reescrito com palavras próprias e a fonte é sempre citada. Se você é titular de direitos e quer a remoção de algum conteúdo, entre em contato.</p>

      <h2>6. Uso responsável</h2>
      <p>As receitas são informativas. Verifique alergias, restrições alimentares e boas práticas de higiene e segurança na cozinha. Não nos responsabilizamos por resultados ou reações ao preparo.</p>

      <h2>7. Mudanças</h2>
      <p>Estes termos podem mudar. Quando a mudança for importante, avisaremos no app.</p>

      <h2>8. Contato</h2>
      <p>Dúvidas e pedidos: emerson_souza.goncalves@outlook.com.</p>
    </article>
  );
}
