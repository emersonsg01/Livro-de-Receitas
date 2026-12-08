import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { edicaoPendente, receitaPorSlug, usuarioAtualId } from "@/lib/receitas/consultas";
import { EMOJI_CATEGORIA, ROTULO_CATEGORIA, ROTULO_DIFICULDADE, ROTULO_TIPO, formatarTempo, fundoDe } from "@/lib/receitas/tipos";

export async function generateMetadata({ params }: PageProps<"/receitas/[slug]">): Promise<Metadata> {
  const r = await receitaPorSlug((await params).slug);
  return r ? { title: r.titulo, description: r.descricao ?? undefined } : { title: "Receita não encontrada" };
}

function quantidade(q: number | null): string {
  if (q == null) return "";
  return Number.isInteger(q) ? String(q) : q.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export default async function PaginaReceita({ params }: PageProps<"/receitas/[slug]">) {
  const r = await receitaPorSlug((await params).slug);
  if (!r) notFound();
  const uid = await usuarioAtualId();
  const ehAutor = !!uid && r.autor_id === uid && r.status === "aprovada";
  const temEdicao = ehAutor && (await edicaoPendente(r.id));
  const total = (r.tempo_preparo_min ?? 0) + (r.tempo_cozimento_min ?? 0);
  const origem = [r.pais?.nome, r.regiao?.nome].filter(Boolean).join(" · ");

  return (
    <article>
      <div className="receita-topo">
        <div className={`receita-foto ${fundoDe(r.slug)}`}>
          {r.imagem ? <img src={r.imagem} alt={`Foto de ${r.titulo}`} /> : <span aria-hidden="true">{EMOJI_CATEGORIA[r.categoria]}</span>}
        </div>
        <div>
          <p className="trilha">
            {r.prato ? <><Link href={`/pratos/${r.prato.slug}`}>{r.prato.nome}</Link>{origem && " › "}</> : null}
            {origem}
          </p>
          {r.status === "pendente" && <p><span className="selo">Aguardando revisão</span></p>}
          {temEdicao && <p role="status"><span className="selo">Sua edição está aguardando revisão</span></p>}
          <h1>{r.titulo}</h1>
          <span className="onda" />
          {r.nome_original && r.nome_original !== r.titulo && <p className="meta">Nome original: <i>{r.nome_original}</i></p>}
          {r.descricao && <p className="meta" style={{ fontSize: "15.5px", marginTop: ".9rem" }}>{r.descricao}</p>}
          <div className="infos linho">
            <div><b>{formatarTempo(total)}</b>tempo total</div>
            <div><b>{r.porcoes ?? "—"}</b>porções</div>
            <div><b>{r.dificuldade ? ROTULO_DIFICULDADE[r.dificuldade] : "—"}</b>dificuldade</div>
            <div><b>{ROTULO_TIPO[r.tipo]}</b>{ROTULO_CATEGORIA[r.categoria].toLowerCase()}</div>
          </div>
          <div style={{ display: "flex", gap: ".6rem", flexWrap: "wrap", alignItems: "center" }}>
            <button className="btn btn-primario" disabled aria-describedby="fotos-em-breve">📸 Eu fiz! Enviar foto</button>
            <span id="fotos-em-breve" className="meta">Envio de fotos em breve</span>
          </div>
          {ehAutor && !temEdicao && (
            <p style={{ marginTop: "1rem" }}><Link className="link" href={`/receitas/${r.slug}/editar`}>Editar receita</Link></p>
          )}
          {r.fonte && <p className="meta" style={{ marginTop: "1rem" }}>Fonte: {r.fonte}</p>}
        </div>
      </div>

      <div className="duas-col">
        <section className="ficha linho" aria-labelledby="tit-ingredientes">
          <h2 id="tit-ingredientes" style={{ marginBottom: ".6rem" }}>Ingredientes</h2>
          <ul className="ingredientes" aria-label="Ingredientes">
            {r.ingredientes.map((i, n) => {
              const texto = [quantidade(i.quantidade), i.unidade, i.unidade ? "de" : "", i.nome, i.observacao ? `(${i.observacao})` : ""]
                .filter(Boolean).join(" ");
              return (
                <li key={n}>
                  <input type="checkbox" id={`ing-${n}`} />
                  <label htmlFor={`ing-${n}`}>{texto}</label>
                  {i.opcional && <span className="etiqueta">opcional</span>}
                </li>
              );
            })}
          </ul>
          <p className="meta" style={{ marginTop: ".8rem" }}>Marque o que já separou ✓</p>
        </section>
        <div>
          <h2 id="tit-preparo" style={{ marginBottom: ".9rem" }}>Modo de preparo</h2>
          <ol className="passos" aria-label="Modo de preparo">
            {r.passos.map((p, n) => (
              <li key={n}><span className="n" aria-hidden="true">{n + 1}</span><p>{p}</p></li>
            ))}
          </ol>
          {r.dicas && (<><h2 style={{ margin: "1.6rem 0 .6rem" }}>Dicas</h2><p>{r.dicas}</p></>)}
          <h2 style={{ margin: "2rem 0 .8rem" }}>Fotos de quem fez</h2>
          {r.fotos.length ? (
            <div className="galeria">
              {r.fotos.map((f) => (
                <figure key={f.id} className="g"><img src={f.imagem} alt={f.legenda ?? `Foto de ${r.titulo}`} /></figure>
              ))}
            </div>
          ) : <p className="meta">Ainda não há fotos. Seja o primeiro!</p>}
        </div>
      </div>
    </article>
  );
}
