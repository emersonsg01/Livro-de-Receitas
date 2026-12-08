import type { Metadata } from "next";
import Link from "next/link";
import { contarErrosImportacao, resumoModeracao } from "@/lib/moderacao/consultas";

export const metadata: Metadata = { title: "Moderação" };

export default async function Painel() {
  const [r, errosImportacao] = await Promise.all([resumoModeracao(), contarErrosImportacao()]);
  const cartoes = [
    { n: r.novas, rotulo: "Receitas pendentes", href: "/admin/receitas" },
    { n: r.edicoes, rotulo: "Edições pendentes", href: "/admin/receitas" },
    { n: r.incertas, rotulo: "Com campos incertos", href: "/admin/receitas" },
    { n: r.fotos, rotulo: "Fotos pendentes", href: "/admin/fotos" },
    { n: errosImportacao, rotulo: "Páginas com erro na importação", href: "/admin/importacoes" },
  ];
  return (
    <>
      <h1>Moderação</h1>
      <span className="onda" />
      <div className="numeros-painel">
        {cartoes.map((c) => (
          <Link key={c.rotulo} href={c.href} className="cartao linho"><b>{c.n}</b><span>{c.rotulo}</span></Link>
        ))}
      </div>
    </>
  );
}
