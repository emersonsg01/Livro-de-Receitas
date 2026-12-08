import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listarPaises } from "@/lib/perfil/dados";
import { pratosParaSelect, receitaPorId } from "@/lib/receitas/consultas";
import { valoresDaReceita } from "@/lib/receitas/valores-form";
import { criarClienteServidor } from "@/lib/supabase/server";
import { FormReceita } from "@/components/receitas/FormReceita";
import { salvarModeracao } from "../../actions";

export const metadata: Metadata = { title: "Editar receita (moderação)" };

export default async function EditarModeracao({ params }: PageProps<"/admin/receitas/[id]/editar">) {
  const id = Number((await params).id);
  const r = await receitaPorId(id);
  if (!r) notFound();
  const [paises, pratos] = await Promise.all([listarPaises(await criarClienteServidor()), pratosParaSelect()]);
  return (
    <div className="pagina-form">
      <h1>Editar: {r.titulo}</h1>
      <FormReceita acao={salvarModeracao.bind(null, r.id)} paises={paises} pratos={pratos} inicial={valoresDaReceita(r)} rotuloEnviar="Salvar alterações" />
    </div>
  );
}
