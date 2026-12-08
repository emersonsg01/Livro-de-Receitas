import type { Metadata } from "next";
import { exigirEstado } from "@/lib/exigir-estado";
import { listarPaises } from "@/lib/perfil/dados";
import { pratosParaSelect } from "@/lib/receitas/consultas";
import { FormReceita } from "@/components/receitas/FormReceita";
import { enviarReceita } from "./actions";

export const metadata: Metadata = { title: "Adicionar receita" };
// A leitura pela câmera (server action desta página) chama a IA e pode levar mais de um minuto.
export const maxDuration = 120;

export default async function Adicionar() {
  const { supabase, usuario } = await exigirEstado("/adicionar");
  const [paises, pratos, { data: perfil }] = await Promise.all([
    listarPaises(supabase),
    pratosParaSelect(),
    supabase.from("profiles").select("pais_codigo").eq("user_id", usuario!.id).single(),
  ]);
  return (
    <div className="pagina-form">
      <h1>Adicionar receita</h1>
      <span className="onda" />
      <p className="meta">Toda receita enviada passa pela moderação antes de aparecer para todo mundo.</p>
      <FormReceita acao={enviarReceita} paises={paises} pratos={pratos} rotuloEnviar="Enviar para revisão" uidCamera={usuario!.id}
        inicial={{ paisCodigo: perfil?.pais_codigo?.trim() ?? undefined }} />
    </div>
  );
}
