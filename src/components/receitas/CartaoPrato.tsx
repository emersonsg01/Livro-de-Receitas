import { IlustracaoCategoria } from "@/components/receitas/IlustracaoCategoria";
import Link from "next/link";
import type { ResumoPrato } from "@/lib/receitas/consultas";
import { fundoDe } from "@/lib/receitas/tipos";

export function CartaoPrato({ p }: { p: ResumoPrato }) {
  return (
    <Link href={`/pratos/${p.slug}`} className="card linho">
      <div className={`foto ${fundoDe(p.slug)}`}><span aria-hidden="true"><IlustracaoCategoria categoria={p.categoria ?? "prato_principal"} /></span></div>
      <div className="corpo">
        <span className="etiqueta">{p.variacoes === 1 ? "1 variação" : `${p.variacoes} variações`}</span>
        <h3>{p.nome}</h3>
        <p className="meta">{p.paises.slice(0, 5).join(" · ")}{p.paises.length > 5 ? "…" : ""}</p>
      </div>
    </Link>
  );
}
