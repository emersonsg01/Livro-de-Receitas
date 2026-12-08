import Link from "next/link";
import { exigirEstado } from "@/lib/exigir-estado";

export default async function LayoutAdmin({ children }: LayoutProps<"/admin">) {
  // O portão já barra quem não é moderador; aqui garante também para renderizações diretas.
  await exigirEstado("/admin");
  return (
    <div className="painel">
      <nav aria-label="Painel" className="painel-nav">
        <Link href="/admin">Resumo</Link>
        <Link href="/admin/receitas">Receitas</Link>
        <Link href="/admin/fotos">Fotos</Link>
        <Link href="/admin/ingredientes">Ingredientes</Link>
        <Link href="/admin/importacoes">Importações</Link>
        <Link href="/admin/usuarios">Usuários</Link>
      </nav>
      <div className="painel-conteudo">{children}</div>
    </div>
  );
}
