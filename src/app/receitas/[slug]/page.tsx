import { lerCredito } from "@/lib/imagens/commons";
import { IlustracaoCategoria } from "@/components/receitas/IlustracaoCategoria";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { edicaoPendente, minhasFotosPendentes, receitaPorSlug, usuarioAtualId } from "@/lib/receitas/consultas";
import { EnviarFoto } from "@/components/receitas/EnviarFoto";
import { GaleriaFotos } from "@/components/receitas/GaleriaFotos";
import { ROTULO_CATEGORIA, ROTULO_DIFICULDADE, ROTULO_TIPO, formatarTempo, fundoDe } from "@/lib/receitas/tipos";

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
  const pendentes = uid && r.status === "aprovada" ? await minhasFotosPendentes(r.id, uid) : [];
  const total = (r.tempo_preparo_min ?? 0) + (r.tempo_cozimento_min ?? 0);
  const origem = [r.pais?.nome, r.regiao?.nome].filter(Boolean).join(" · ");
  const credito = lerCredito(r.imagem_credito);

  return (
    <article>
      <div className="receita-topo">
        <div>
          <div className={`receita-foto ${fundoDe(r.slug)}`}>
            {r.imagem ? <img src={r.imagem} alt={`Foto de ${r.titulo}`} /> : <span><IlustracaoCategoria categoria={r.categoria} titulo={r.titulo} /></span>}
          </div>
          {r.imagem && credito && (
            <p className="credito-foto">
              Foto: {credito.autor} · {credito.licenca_url
                ? <a href={credito.licenca_url} target="_blank" rel="noopener noreferrer">{credito.licenca}</a>
                : credito.licenca} · via <a href={credito.fonte_url} target="_blank" rel="noopener noreferrer">{new URL(credito.fonte_url).hostname === "commons.wikimedia.org" ? "Wikimedia Commons" : "fonte"}</a>
            </p>
          )}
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
          {r.status === "aprovada" && <EnviarFoto receitaId={r.id} slug={r.slug} uid={uid} />}
          {ehAutor && !temEdicao && (
            <p style={{ marginTop: "1rem" }}><Link className="link" href={`/receitas/${r.slug}/editar`}>Editar receita</Link></p>
          )}
          {r.autor_removido && <p className="meta" style={{ marginTop: "1rem" }}>Enviada por: <i>autor removido</i></p>}
          {r.fonte && (
            <p className="meta" style={{ marginTop: "1rem" }}>
              {r.origem === "livro" ? <>Adaptado de <cite>{r.fonte}</cite></> : <>Fonte: {r.fonte}</>}
            </p>
          )}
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
          <GaleriaFotos titulo={r.titulo} aprovadas={r.fotos} pendentes={pendentes} />
        </div>
      </div>
    </article>
  );
}
