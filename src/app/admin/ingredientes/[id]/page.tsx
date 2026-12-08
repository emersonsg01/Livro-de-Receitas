import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { CATEGORIAS_INGREDIENTE, ROTULO_CATEGORIA_INGREDIENTE } from "@/lib/receitas/ingredientes";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { ConfirmarMescla } from "@/components/admin/ConfirmarMescla";
import { mesclarIngrediente, salvarIngrediente } from "../actions";

export const metadata: Metadata = { title: "Editar ingrediente" };

export default async function EditarIngrediente({ params, searchParams }: PageProps<"/admin/ingredientes/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const supabase = await criarClienteServidor();
  const [{ data: i }, { count }, { data: nomes }] = await Promise.all([
    supabase.from("ingredientes").select("id, nome, sinonimos, basico, categoria, pai:pai_id(nome)").eq("id", id).maybeSingle(),
    supabase.from("receita_ingredientes").select("id", { count: "exact", head: true }).eq("ingrediente_id", id),
    supabase.from("ingredientes").select("nome").order("nome"),
  ]);
  if (!i) notFound();
  const msg = mensagemPainel(await searchParams);
  return (
    <>
      <p className="meta"><Link className="link" href="/admin/ingredientes">← Ingredientes</Link></p>
      <h1>{i.nome}</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      <p className="meta">Usado em {count ?? 0} {count === 1 ? "receita" : "receitas"}.</p>
      <datalist id="nomes-ingredientes">{(nomes ?? []).map((n) => <option key={n.nome} value={n.nome} />)}</datalist>
      <form className="cartao linho form-ingrediente" action={salvarIngrediente.bind(null, i.id)}>
        <label className="campo-rotulo" htmlFor="sinonimos">Sinônimos (separados por vírgula)</label>
        <input id="sinonimos" name="sinonimos" className="entrada" defaultValue={i.sinonimos.join(", ")} />
        <label className="campo-rotulo" htmlFor="pai">Família (pai)</label>
        <input id="pai" name="pai" className="entrada" list="nomes-ingredientes" defaultValue={i.pai?.nome ?? ""} placeholder="ex.: queijo" />
        <label className="campo-rotulo" htmlFor="categoria">Categoria</label>
        <select id="categoria" name="categoria" className="entrada" defaultValue={i.categoria}>
          {CATEGORIAS_INGREDIENTE.map((c) => <option key={c} value={c}>{ROTULO_CATEGORIA_INGREDIENTE[c]}</option>)}
        </select>
        <label className="caixa"><input type="checkbox" name="basico" value="1" defaultChecked={i.basico} /><span>Básico (não conta como faltando na busca)</span></label>
        <button className="btn btn-primario" style={{ marginTop: "1rem" }}>Salvar ingrediente</button>
      </form>
      <ConfirmarMescla nome={i.nome} usos={count ?? 0} acao={mesclarIngrediente.bind(null, i.id)} />
    </>
  );
}
