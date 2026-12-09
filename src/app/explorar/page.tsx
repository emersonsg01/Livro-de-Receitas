import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CartaoReceita } from "@/components/receitas/CartaoReceita";
import { PainelFiltros } from "@/components/receitas/PainelFiltros";
import { buscar, ingredientesPorIds, opcoesDeFiltro } from "@/lib/receitas/consultas";
import { lerFiltros, paraQuery, POR_PAGINA, FALTANDO_PADRAO, FALTANDO_TODAS } from "@/lib/receitas/filtros";

export const metadata: Metadata = { title: "Explorar receitas" };

export default async function Explorar({ searchParams }: PageProps<"/explorar">) {
  const f = lerFiltros(await searchParams);
  const [{ itens, total }, escolhidos, opcoes] = await Promise.all([buscar(f), ingredientesPorIds(f.ing), opcoesDeFiltro()]);
  if (!itens.length && f.pagina > 1) redirect(`/explorar?${paraQuery({ ...f, pagina: 1 })}`);
  const comIngredientes = f.ing.length > 0;
  const temMais = total > f.pagina * POR_PAGINA;

  return (
    <div className="layout-busca">
      <PainelFiltros f={f} escolhidos={escolhidos} opcoes={opcoes} />
      <div>
        <div className="secao-tit" style={{ marginTop: 0 }}>
          <div>
            <h1 style={{ fontSize: "1.9rem", margin: 0 }}>Receitas</h1>
            <span className="onda" />
          </div>
          <span className="meta" aria-live="polite">
            {total === 1 ? "1 receita" : `${total.toLocaleString("pt-BR")} receitas`}
            {comIngredientes && total > 0 ? " · ordenadas pelo que você já tem" : ""}
          </span>
        </div>
        <section aria-label="Resultados">
          {itens.length ? (
            <div className="grade">
              {itens.map((r) => <CartaoReceita key={r.id} r={r} mostrarFaltando={comIngredientes} />)}
            </div>
          ) : (
            <div className="cartao linho" style={{ textAlign: "center" }}>
              <p>Nenhuma receita encontrada com esses filtros.</p>
              {comIngredientes && (f.faltando ?? FALTANDO_PADRAO) < FALTANDO_TODAS && (
                <p><Link className="link" href={`/explorar?${paraQuery({ ...f, faltando: FALTANDO_TODAS, pagina: 1 })}`}>
                  Mostrar receitas que pedem mais ingredientes</Link></p>
              )}
              <Link className="link" href="/explorar">Limpar filtros</Link>
            </div>
          )}
        </section>
        {temMais && (
          <div className="mais">
            <Link className="btn btn-sec" href={`/explorar?${paraQuery({ ...f, pagina: f.pagina + 1 })}`}>Mais receitas</Link>
          </div>
        )}
      </div>
    </div>
  );
}
