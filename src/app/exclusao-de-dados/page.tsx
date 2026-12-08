import type { Metadata } from "next";
import Link from "next/link";
import { criarClienteAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Exclusão de dados" };

async function statusDoPedido(codigo: string): Promise<"concluido" | "sem_dados" | null> {
  if (!/^[A-Za-z0-9]{16,64}$/.test(codigo)) return null;
  const { data } = await criarClienteAdmin().from("pedidos_exclusao").select("status").eq("codigo", codigo).maybeSingle();
  return (data?.status as "concluido" | "sem_dados" | undefined) ?? null;
}

export default async function ExclusaoDeDados({ searchParams }: PageProps<"/exclusao-de-dados">) {
  const bruto = (await searchParams).codigo;
  const codigo = typeof bruto === "string" ? bruto.trim() : "";
  const status = codigo ? await statusDoPedido(codigo) : null;

  return (
    <article className="texto-legal">
      <h1>Exclusão de dados</h1>
      {codigo && (
        <p className={status ? "aviso-ok" : "erro"} role="status">
          {status === "concluido" && <>Pedido <code>{codigo}</code> recebido: seus dados foram apagados.</>}
          {status === "sem_dados" && <>Pedido <code>{codigo}</code> recebido: não havia dados ligados a essa conta do Facebook.</>}
          {!status && <>Código de pedido não encontrado. Confira o link ou fale com a gente pelo contato abaixo.</>}
        </p>
      )}
      <h2>Como apagar seus dados</h2>
      <ol>
        <li>Entre na sua conta e abra <Link className="link" href="/perfil/excluir">Perfil › Excluir minha conta</Link>. A exclusão é imediata.</li>
        <li>Se você entrou pelo Facebook, também pode remover o app em <i>Configurações › Apps e sites</i> no Facebook e pedir a exclusão por lá: recebemos o pedido e apagamos a conta automaticamente.</li>
        <li>Se não conseguir entrar, escreva para o contato da <Link className="link" href="/privacidade">Política de Privacidade</Link> com o assunto “Exclusão de dados”.</li>
      </ol>
      <p>O que é apagado: cadastro, fotos de pratos e receitas ainda não aprovadas. Receitas já publicadas continuam no livro como de “autor removido”.</p>
    </article>
  );
}
