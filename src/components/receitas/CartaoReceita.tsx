import { IlustracaoCategoria } from "@/components/receitas/IlustracaoCategoria";
import Link from "next/link";
import { ROTULO_TIPO, formatarTempo, fundoDe, type ResumoReceita } from "@/lib/receitas/tipos";

/** Cartão de receita para grades (busca, início). */
export function CartaoReceita({ r, mostrarFaltando = false }: { r: ResumoReceita; mostrarFaltando?: boolean }) {
  const meta = [r.pais_nome, formatarTempo(r.tempo_total)].filter((x) => x && x !== "—").join(" · ");
  return (
    <Link href={`/receitas/${r.slug}`} className="card linho">
      <div className={`foto ${fundoDe(r.slug)}`}>
        {r.imagem ? <img src={r.imagem} alt="" /> : <span aria-hidden="true"><IlustracaoCategoria categoria={r.categoria} /></span>}
      </div>
      <div className="corpo">
        <span className="etiqueta">{ROTULO_TIPO[r.tipo].toLowerCase()}</span>
        <h3>{r.titulo}</h3>
        {meta && <p className="meta">{meta}</p>}
        {mostrarFaltando && (
          <>
            <div className="barra" role="img" aria-label={`Você tem ${r.porcentagem}% dos ingredientes`}><i style={{ width: `${r.porcentagem}%` }} /></div>
            <p className="falta">
              <span className="porcentagem">{r.porcentagem}%</span>
              {r.faltando.length ? <> · Falta: {r.faltando.join(", ")}</> : <> · Você tem tudo!</>}
            </p>
          </>
        )}
      </div>
    </Link>
  );
}
