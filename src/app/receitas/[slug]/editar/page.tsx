import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { exigirEstado } from "@/lib/exigir-estado";
import { listarPaises } from "@/lib/perfil/dados";
import { pratosParaSelect, receitaPorSlug } from "@/lib/receitas/consultas";
import { FormReceita } from "@/components/receitas/FormReceita";
import { valoresDaReceita } from "@/lib/receitas/valores-form";
import { enviarEdicao } from "./actions";

export const metadata: Metadata = { title: "Editar receita" };

export default async function EditarReceita({ params }: PageProps<"/receitas/[slug]/editar">) {
  const { slug } = await params;
  const { supabase, usuario } = await exigirEstado(`/receitas/${slug}/editar`);
  // /receitas é rota pública, então o portão deixa o visitante passar: aqui o login é exigido.
  if (!usuario) redirect(`/entrar?volta=${encodeURIComponent(`/receitas/${slug}/editar`)}`);
  const r = await receitaPorSlug(slug);
  // Só o autor edita, e só a versão publicada (Review Focus 2).
  if (!r || r.status !== "aprovada" || r.autor_id !== usuario.id) notFound();
  const [paises, pratos] = await Promise.all([listarPaises(supabase), pratosParaSelect()]);
  return (
    <div className="pagina-form">
      <h1>Editar receita</h1>
      <span className="onda" />
      <p className="meta">A versão atual continua no ar até a moderação aprovar a sua edição.</p>
      <FormReceita acao={enviarEdicao.bind(null, r.id)} paises={paises} pratos={pratos}
        inicial={valoresDaReceita(r)} rotuloEnviar="Enviar edição para revisão" />
    </div>
  );
}
