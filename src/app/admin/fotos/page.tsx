import type { Metadata } from "next";
import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { aprovarFoto, recusarFoto } from "./actions";

export const metadata: Metadata = { title: "Fotos pendentes" };

export default async function FotosPendentes({ searchParams }: PageProps<"/admin/fotos">) {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("fotos_pratos")
    .select("id, imagem, legenda, criado_em, receita:receitas(slug, titulo)")
    .eq("status", "pendente").order("criado_em").limit(60);
  const fotos = (data ?? []).filter((f) => f.imagem.startsWith("envios/"));
  const { data: urls } = fotos.length
    ? await supabase.storage.from("envios").createSignedUrls(fotos.map((f) => f.imagem.slice(7)), 600)
    : { data: [] };
  const msg = mensagemPainel(await searchParams);
  return (
    <>
      <h1>Fotos pendentes</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      {fotos.length ? (
        <ul className="grade-fotos-mod">
          {fotos.map((f, i) => (
            <li key={f.id} className="cartao linho">
              {urls?.[i]?.signedUrl ? <img src={urls[i].signedUrl} alt={f.legenda ?? "Foto enviada"} /> : <p className="meta">Arquivo indisponível</p>}
              <p><b>{f.legenda ?? "Sem legenda"}</b></p>
              {f.receita && <p className="meta">Receita: <Link className="link" href={`/receitas/${f.receita.slug}`}>{f.receita.titulo}</Link></p>}
              <form action={aprovarFoto.bind(null, f.id)}><button className="btn btn-primario">Aprovar</button></form>
              <form action={recusarFoto.bind(null, f.id)} className="form-recusa">
                <label className="campo-rotulo" htmlFor={`motivo-${f.id}`}>Motivo</label>
                <input id={`motivo-${f.id}`} name="motivo" className="entrada" maxLength={500} />
                <button className="btn btn-sec">Recusar</button>
              </form>
            </li>
          ))}
        </ul>
      ) : <p className="meta">Nenhuma foto aguardando revisão.</p>}
    </>
  );
}
