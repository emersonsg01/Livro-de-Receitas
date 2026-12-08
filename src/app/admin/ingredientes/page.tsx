import type { Metadata } from "next";
import Link from "next/link";
import { criarClienteServidor } from "@/lib/supabase/server";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { CATEGORIAS_INGREDIENTE, ROTULO_CATEGORIA_INGREDIENTE } from "@/lib/receitas/ingredientes";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { criarIngrediente } from "./actions";

export const metadata: Metadata = { title: "Ingredientes" };

export default async function Ingredientes({ searchParams }: PageProps<"/admin/ingredientes">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const supabase = await criarClienteServidor();
  let ids: number[] | null = null;
  if (q) {
    const { data } = await supabase.rpc("sugerir_ingredientes", { q, limite: 50 });
    ids = (data ?? []).map((s) => s.id);
  }
  let consulta = supabase.from("ingredientes").select("id, nome, sinonimos, basico, categoria, pai:pai_id(nome)").order("nome").limit(200);
  if (ids) consulta = consulta.in("id", ids.length ? ids : [0]);
  const { data: lista } = await consulta;
  const msg = mensagemPainel(sp);

  return (
    <>
      <h1>Ingredientes</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      <form className="filtros-painel" method="get" role="search">
        <label>Buscar ingrediente <input name="q" className="entrada" defaultValue={q} placeholder="nome ou sinônimo" /></label>
        <button className="btn btn-sec">Buscar</button>
      </form>
      <form className="filtros-painel cartao linho" action={criarIngrediente}>
        <label>Nome do ingrediente novo <input name="nome" className="entrada" maxLength={80} /></label>
        <label>Categoria
          <select name="categoria" className="entrada" defaultValue="outros">
            {CATEGORIAS_INGREDIENTE.map((c) => <option key={c} value={c}>{ROTULO_CATEGORIA_INGREDIENTE[c]}</option>)}
          </select>
        </label>
        <button className="btn btn-primario">Criar ingrediente</button>
      </form>
      <div className="tabela-rolagem">
        <table className="tabela">
          <caption className="sr-only">Ingredientes cadastrados</caption>
          <thead><tr><th>Nome</th><th>Sinônimos</th><th>Família</th><th>Categoria</th><th>Básico</th><th><span className="sr-only">Ações</span></th></tr></thead>
          <tbody>
            {(lista ?? []).map((i) => (
              <tr key={i.id}>
                <td>{i.nome}</td>
                <td>{i.sinonimos.join(", ") || "—"}</td>
                <td>{i.pai?.nome ?? "—"}</td>
                <td>{ROTULO_CATEGORIA_INGREDIENTE[i.categoria]}</td>
                <td>{i.basico ? "Sim" : "—"}</td>
                <td><Link className="link" href={`/admin/ingredientes/${i.id}`} aria-label={`Editar ${i.nome}`}>Editar</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
