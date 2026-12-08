import Link from "next/link";
import { AtivarRevela } from "@/components/AtivarRevela";
import { CartaoPrato } from "@/components/receitas/CartaoPrato";
import { CartaoReceita } from "@/components/receitas/CartaoReceita";
import { SeletorIngredientes } from "@/components/receitas/SeletorIngredientes";
import { fotosRecentes, listarPratos, numerosDoAcervo, receitasRecentes } from "@/lib/receitas/consultas";

export default async function Inicio({ searchParams }: PageProps<"/">) {
  const contaExcluida = (await searchParams).conta === "excluida";
  const [numeros, pratos, recentes, fotos] = await Promise.all([numerosDoAcervo(), listarPratos(), receitasRecentes(8), fotosRecentes(8)]);
  const n = (v: number) => v.toLocaleString("pt-BR");

  return (
    <>
      {contaExcluida && <p className="aviso-ok" role="status" style={{ margin: "1rem auto 0", maxWidth: 720 }}>Sua conta foi excluída. Obrigado por cozinhar com a gente.</p>}
      <section className="hero" aria-labelledby="titulo-inicio">
        <div className="hero-fundo" aria-hidden="true"><div className="blob b1" /><div className="blob b2" /><div className="blob b3" /></div>
        <span className="ingrediente-voa" aria-hidden="true" style={{ right: "34%", top: "12%" }}>🍅</span>
        <span className="ingrediente-voa" aria-hidden="true" style={{ right: "6%", top: "14%", animationDelay: "-2s" }}>🌿</span>
        <span className="ingrediente-voa" aria-hidden="true" style={{ right: "26%", bottom: "10%", animationDelay: "-4s", fontSize: "1.6rem" }}>🧄</span>
        <div className="vapor" aria-hidden="true"><i /><i /><i /></div>
        <div className="prato-hero" aria-hidden="true">🥘</div>
        <h1 id="titulo-inicio">O que dá pra cozinhar com <em className="serif">o que você tem?</em></h1>
        <p className="lead">Marque os ingredientes da sua cozinha e descubra receitas — e as versões do mesmo prato pelo mundo.</p>
        <form className="busca-ing" action="/explorar" method="get">
          <SeletorIngredientes rotulo="Seus ingredientes" rotuloVisivel />
          <button className="btn btn-primario">Ver receitas →</button>
        </form>
      </section>

      <div className="faixa linho" data-revela>
        <div><b data-testid="num-receitas">{n(numeros.receitas)}</b><span>receitas</span></div>
        <div><b>{n(numeros.paises)}</b><span>países</span></div>
        <div><b>{n(numeros.pratos)}</b><span>pratos com variações</span></div>
        <div><b>{n(numeros.fotos)}</b><span>fotos de quem fez</span></div>
      </div>

      <section aria-labelledby="tit-pratos">
        <div className="secao-tit" data-revela>
          <div><h2 id="tit-pratos">Um prato, muitas histórias</h2><span className="onda" /></div>
          <Link className="meta" href="/pratos">ver todos →</Link>
        </div>
        <div className="grade">{pratos.slice(0, 4).map((p) => <CartaoPrato key={p.id} p={p} />)}</div>
      </section>

      <section aria-labelledby="tit-recentes">
        <div className="secao-tit" data-revela>
          <div><h2 id="tit-recentes">Receitas recentes</h2><span className="onda" /></div>
          <Link className="meta" href="/explorar">explorar todas →</Link>
        </div>
        <div className="grade">{recentes.map((r) => <CartaoReceita key={r.id} r={r} />)}</div>
      </section>

      <section aria-labelledby="tit-fotos">
        <div className="secao-tit" data-revela>
          <div><h2 id="tit-fotos">Fotos de quem fez</h2><span className="onda" /></div>
        </div>
        {fotos.length ? (
          <div className="galeria">
            {fotos.map((f) => (
              <Link key={f.id} href={`/receitas/${f.slug}`} className="g">
                <img src={f.url} alt={f.legenda ? `${f.legenda} — ${f.titulo}` : `Foto de ${f.titulo}`} loading="lazy" />
              </Link>
            ))}
          </div>
        ) : <p className="meta">As fotos de quem cozinhou aparecem aqui.</p>}
      </section>
      <AtivarRevela />
    </>
  );
}
