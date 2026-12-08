import { IlustracaoCategoria } from "@/components/receitas/IlustracaoCategoria";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapaPrato, coordenadasDoPais } from "@/components/receitas/MapaPrato";
import { pratoPorSlug } from "@/lib/receitas/consultas";
import { pinosDoPrato } from "@/lib/receitas/mapa";
import { EMOJI_CONTINENTE, ROTULO_TIPO, formatarTempo, fundoDe } from "@/lib/receitas/tipos";

export async function generateMetadata({ params }: PageProps<"/pratos/[slug]">): Promise<Metadata> {
  const p = await pratoPorSlug((await params).slug);
  return p ? { title: p.nome, description: p.descricao ?? undefined } : { title: "Prato não encontrado" };
}

export default async function PaginaPrato({ params }: PageProps<"/pratos/[slug]">) {
  const prato = await pratoPorSlug((await params).slug);
  if (!prato) notFound();

  const pinos = pinosDoPrato(prato.variacoes.map((v) => ({ slug: v.slug, titulo: v.titulo, paisCodigo: v.pais?.codigo ?? null })), coordenadasDoPais);
  const nomesPaises = Object.fromEntries(prato.variacoes.filter((v) => v.pais).map((v) => [v.pais!.codigo, v.pais!.nome]));
  const porContinente = new Map<string, typeof prato.variacoes>();
  for (const v of prato.variacoes) {
    const c = v.pais?.continente || "Outros";
    porContinente.set(c, [...(porContinente.get(c) ?? []), v]);
  }
  const continentes = [...porContinente].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "pt"));
  const n = prato.variacoes.length;
  const [primeira, ...resto] = prato.nome.split(" pelo mundo");

  return (
    <>
      <div className="mae-topo">
        <div>
          <span className="etiqueta">Prato pelo mundo · {n === 1 ? "1 variação" : `${n} variações`}</span>
          <h1>{primeira}{resto.length ? <> <em className="serif" style={{ color: "var(--primary)" }}>pelo mundo</em></> : null}</h1>
          <span className="onda" />
          {prato.descricao && <p className="meta" style={{ fontSize: "16px", maxWidth: "48ch", marginTop: "1rem" }}>{prato.descricao}</p>}
        </div>
        <MapaPrato pinos={pinos} nomesPaises={nomesPaises} />
      </div>

      {continentes.map(([continente, variacoes]) => (
        <section key={continente} className="continente" aria-labelledby={`cont-${fundoDe(continente)}-${continente.length}`}>
          <h2 id={`cont-${fundoDe(continente)}-${continente.length}`}><span aria-hidden="true">{EMOJI_CONTINENTE[continente] ?? "🌐"}</span> {continente}</h2>
          <div className="variacoes">
            {variacoes.map((v) => (
              <Link key={v.slug} href={`/receitas/${v.slug}`} className="card var linho">
                <div className={`mini ${fundoDe(v.slug)}`}><span aria-hidden="true"><IlustracaoCategoria categoria={v.categoria} /></span></div>
                <div>
                  <h3>{v.titulo}</h3>
                  <p className="meta">{[v.pais?.nome, v.regiao, formatarTempo(v.tempo_total)].filter((x) => x && x !== "—").join(" · ")}</p>
                  <span className="etiqueta">{ROTULO_TIPO[v.tipo].toLowerCase()}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
