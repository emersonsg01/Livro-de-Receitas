import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { pratosParaSelect, receitaPorId } from "@/lib/receitas/consultas";
import { ingredientesCanonicos, nomeDoAutor, sugestoesDaReceita, urlPrivada } from "@/lib/moderacao/consultas";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { ROTULO_CATEGORIA, ROTULO_DIFICULDADE, ROTULO_TIPO, formatarTempo } from "@/lib/receitas/tipos";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { MotivoRejeicao } from "@/components/admin/MotivoRejeicao";
import { aprovar, descartarFotoSugerida, juntar, ligarPrato, recusar, resolverSugestao } from "../actions";

export const metadata: Metadata = { title: "Revisar receita" };

const STATUS: Record<string, string> = { pendente: "Aguardando revisão", aprovada: "Aprovada", rejeitada: "Recusada" };

export default async function RevisarReceita({ params, searchParams }: PageProps<"/admin/receitas/[id]">) {
  const id = Number((await params).id);
  const r = await receitaPorId(id);
  if (!r) notFound();
  const [original, autor, scan, pratos, sugestoes, fotoSugerida] = await Promise.all([
    r.revisao_de ? receitaPorId(r.revisao_de) : Promise.resolve(null),
    nomeDoAutor(r.autor_id, r.autor_removido),
    urlPrivada(r.imagem_original),
    pratosParaSelect(),
    sugestoesDaReceita(r.id),
    r.imagem ? Promise.resolve(null) : urlPrivada(r.imagem_sugerida),
  ]);
  const canonicos = sugestoes.length ? await ingredientesCanonicos() : [];
  const msg = mensagemPainel(await searchParams);
  const incerto = (campo: string) => (r.campos_incertos.some((c) => c === campo || c.startsWith(`${campo}.`) || c.startsWith(`${campo}[`)) ? "incerto" : undefined);
  const dif = (a: unknown, b: unknown) => (original && JSON.stringify(a) !== JSON.stringify(b) ? "diferente" : undefined);
  const pendente = r.status === "pendente";

  return (
    <>
      <p className="meta"><Link className="link" href="/admin/receitas">← Fila</Link> · #{r.id} · {STATUS[r.status]} · {autor}{r.lote_id != null && ` · lote ${r.lote_id}`}</p>
      <AvisoPainel {...msg} />
      {original && <p className="aviso-edicao">Edição de <Link className="link" href={`/receitas/${original.slug}`}>{original.titulo}</Link>. As partes alteradas estão marcadas.</p>}
      {r.campos_incertos.length > 0 && (
        <p className="aviso-incerto" role="note">Campos incertos (confira com a imagem original): {r.campos_incertos.join(", ")}</p>
      )}

      <div className={scan ? "revisao-duas" : undefined}>
        <article className="cartao linho revisao">
          <h1 className={[incerto("titulo"), dif(r.titulo, original?.titulo)].filter(Boolean).join(" ") || undefined}>{r.titulo}</h1>
          <p className="meta">
            {[r.pais?.nome, ROTULO_TIPO[r.tipo], ROTULO_CATEGORIA[r.categoria], r.dificuldade && ROTULO_DIFICULDADE[r.dificuldade],
              formatarTempo((r.tempo_preparo_min ?? 0) + (r.tempo_cozimento_min ?? 0)), r.porcoes && `${r.porcoes} porções`].filter(Boolean).join(" · ")}
          </p>
          {r.prato && <p className="meta">Prato-mãe: {r.prato.nome}</p>}
          {r.descricao && <p className={dif(r.descricao, original?.descricao)}>{r.descricao}</p>}
          <h2>Ingredientes</h2>
          <ul aria-label="Ingredientes" className={[incerto("ingredientes"), dif(r.ingredientes, original?.ingredientes)].filter(Boolean).join(" ") || undefined}>
            {r.ingredientes.map((i) => (
              <li key={i.id}>{[i.quantidade, i.unidade, i.nome].filter((x) => x != null && x !== "").join(" ")}{i.observacao && ` (${i.observacao})`}{i.opcional && " — opcional"}</li>
            ))}
          </ul>
          <h2>Modo de preparo</h2>
          <ol aria-label="Modo de preparo" className={[incerto("passos"), dif(r.passos, original?.passos)].filter(Boolean).join(" ") || undefined}>
            {r.passos.map((p, n) => <li key={n}>{p}</li>)}
          </ol>
          {r.dicas && <><h2>Dicas</h2><p className={dif(r.dicas, original?.dicas)}>{r.dicas}</p></>}
          {r.fonte && <p className="meta">Fonte: {r.fonte}</p>}
        </article>
        {scan && (
          <figure className="cartao scan">
            <img src={scan} alt="Página original escaneada" />
            <figcaption className="meta">Imagem original (privada)</figcaption>
          </figure>
        )}
      </div>

      {sugestoes.length > 0 && (
        <section className="cartao linho revisao" aria-labelledby="titulo-sugestoes">
          <h2 id="titulo-sugestoes">Ingredientes sugeridos pela IA</h2>
          <p className="meta">Estes ingredientes não existem no cadastro. Crie ou ligue cada um a um existente para poder aprovar.</p>
          <ul className="lista-sugestoes">
            {sugestoes.map((g) => (
              <li key={g.linha}>
                <b>{g.nome}</b>{(g.quantidade != null || g.unidade) && <span className="meta"> · {[g.quantidade, g.unidade].filter((x) => x != null && x !== "").join(" ")}</span>}
                <form action={resolverSugestao.bind(null, r.id, g.linha)} className="sugestao-acoes">
                  <button className="btn btn-sec" name="acao" value="criar">Criar ingrediente “{g.nome}”</button>
                  <label className="campo-rotulo" htmlFor={`ligar-${g.linha}`}>Ligar “{g.nome}” a</label>
                  <select id={`ligar-${g.linha}`} name="ingrediente" className="entrada" defaultValue="">
                    <option value="">Escolha…</option>
                    {canonicos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                  <button className="btn btn-sec" name="acao" value="ligar">Ligar a existente</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      {fotoSugerida && (
        <section className="cartao linho revisao foto-sugerida" aria-labelledby="titulo-foto-sugerida">
          <h2 id="titulo-foto-sugerida">Foto sugerida</h2>
          <img src={fotoSugerida} alt="Foto do prato sugerida" />
          <p className="meta">Recortada da página pela IA. Ao aprovar, vira a foto da receita.</p>
          <form action={descartarFotoSugerida.bind(null, r.id)}><button className="btn btn-sec">Descartar foto</button></form>
        </section>
      )}

      <section className="acoes-revisao" aria-label="Ações">
        {pendente && (
          <div className="cartao linho">
            <form action={aprovar.bind(null, r.id)}><button className="btn btn-primario">Aprovar</button></form>
            <MotivoRejeicao acao={recusar.bind(null, r.id)} />
          </div>
        )}
        <div className="cartao linho">
          <Link className="btn btn-sec" href={`/admin/receitas/${r.id}/editar`}>Editar</Link>
        </div>
        <form className="cartao linho" action={ligarPrato.bind(null, r.id)}>
          <label className="campo-rotulo" htmlFor="pratoId">Prato-mãe</label>
          <select id="pratoId" name="pratoId" className="entrada" defaultValue={r.prato?.id ?? ""}>
            <option value="">Escolha…</option>
            {pratos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <button className="btn btn-sec" name="acao" value="ligar">Ligar ao prato</button>
          <label className="campo-rotulo" htmlFor="pratoNovo">Nome do prato novo</label>
          <input id="pratoNovo" name="pratoNovo" className="entrada" maxLength={120} />
          <button className="btn btn-sec" name="acao" value="criar">Criar prato e ligar</button>
        </form>
        {pendente && (
          <form className="cartao linho" action={juntar.bind(null, r.id)}>
            <label className="campo-rotulo" htmlFor="outra">Número da outra receita</label>
            <input id="outra" name="outra" className="entrada" inputMode="numeric" placeholder="ex.: 128" />
            <p className="meta">Os passos e ingredientes da outra entram no fim desta, e a outra é apagada.</p>
            <button className="btn btn-sec">Juntar receitas</button>
          </form>
        )}
      </section>
    </>
  );
}
