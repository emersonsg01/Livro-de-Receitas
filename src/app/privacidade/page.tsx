import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de Privacidade" };

export default function Privacidade() {
  return (
    <article className="texto-legal">
      <p className="meta">Versão de 7 de dezembro de 2026</p>
      <h1 style={{ fontSize: "2.2rem", margin: ".3rem 0 0" }}>Política de Privacidade</h1>
      <span className="onda" />

      <p>Esta política explica quais dados pessoais o Livro de Receitas coleta, para quê e quais são os seus direitos, conforme a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018).</p>

      <h2>1. Dados que coletamos</h2>
      <ul>
        <li><strong>Conta:</strong> e-mail e senha (guardada de forma criptografada), ou os dados básicos enviados pelo Google ou pela Meta quando você entra por eles (nome, e-mail e foto).</li>
        <li><strong>Perfil:</strong> nome, sobrenome, data de nascimento, país, estado e cidade.</li>
        <li><strong>Conteúdo:</strong> receitas, fotos de pratos e imagens de páginas que você envia.</li>
        <li><strong>Preferências:</strong> tema e aparência escolhidos.</li>
        <li><strong>Técnicos:</strong> cookies necessários para manter você conectado.</li>
      </ul>

      <h2>2. Para que usamos</h2>
      <ul>
        <li>Criar e manter sua conta e sua sessão.</li>
        <li>Confirmar a idade mínima de 13 anos (data de nascimento).</li>
        <li>Mostrar a origem regional das receitas e entender de onde vêm nossos usuários (país, estado e cidade, sempre de forma agregada).</li>
        <li>Moderar e publicar o conteúdo que você envia.</li>
        <li>Ler imagens de receitas com inteligência artificial, quando você usa a câmera ou o envio de páginas. As imagens são processadas por um provedor de IA (Anthropic, ou um modelo rodando no servidor do próprio site) apenas para extrair a receita.</li>
      </ul>
      <p>Não vendemos seus dados e não os usamos para publicidade.</p>

      <h2>3. Com quem compartilhamos</h2>
      <p>Somente com provedores necessários para o funcionamento do app: hospedagem e banco de dados (Supabase e Vercel), login social (Google e Meta, se você escolher) e leitura de imagens (Anthropic, quando o site usa o Claude). Seu nome aparece publicamente apenas como autor de receitas e fotos aprovadas.</p>

      <h2>4. Por quanto tempo guardamos</h2>
      <p>Enquanto sua conta existir. Ao excluir a conta, apagamos seu cadastro, suas fotos de pratos e suas receitas ainda não aprovadas; receitas já aprovadas permanecem no ar como de “autor removido”, sem identificar você.</p>

      <h2>5. Seus direitos</h2>
      <p>Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados, e revogar consentimentos. Você mesmo pode excluir a conta em <Link className="link" href="/perfil/excluir">Perfil › Excluir minha conta</Link>. Para qualquer outro pedido, escreva para o contato abaixo e responderemos em até 15 dias.</p>

      <h2>6. Exclusão de dados (login pela Meta/Facebook)</h2>
      <p>Se você entrou pelo Facebook e quer apagar seus dados, use a opção de excluir conta no perfil, remova o app nas configurações do Facebook pedindo a exclusão (recebemos o pedido e apagamos a conta automaticamente) ou envie um e-mail para o contato abaixo com o assunto “Exclusão de dados”. As instruções e o status do pedido ficam em <Link className="link" href="/exclusao-de-dados">Exclusão de dados</Link>.</p>

      <h2>7. Crianças e adolescentes</h2>
      <p>Não é permitido criar conta com menos de 13 anos. Se identificarmos uma conta nessa situação, ela será removida.</p>

      <h2>8. Contato do controlador</h2>
      <p>Emerson de Souza Gonçalves — emerson_souza.goncalves@outlook.com.</p>
    </article>
  );
}
