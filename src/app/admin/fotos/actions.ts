"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { urlPublica } from "@/lib/imagens/urls";

async function exigirModerador() {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("eh_moderador");
  if (!data) redirect("/");
  return supabase;
}

/** Copia a foto do bucket privado para o público, marca como aprovada e apaga o original. */
export async function aprovarFoto(id: number): Promise<void> {
  const supabase = await exigirModerador();
  const { data: foto } = await supabase.from("fotos_pratos").select("id, imagem, receita_id, status").eq("id", id).single();
  if (!foto || foto.status !== "pendente" || !foto.imagem.startsWith("envios/")) redirect("/admin/fotos?erro=falhou");
  const admin = criarClienteAdmin();
  const origem = foto.imagem.slice("envios/".length);
  const destino = `${foto.receita_id}/${crypto.randomUUID()}.jpg`;
  const { data: arquivo, error: e1 } = await admin.storage.from("envios").download(origem);
  if (e1 || !arquivo) redirect("/admin/fotos?erro=falhou");
  const { error: e2 } = await admin.storage.from("fotos").upload(destino, arquivo, { contentType: arquivo.type || "image/jpeg" });
  if (e2) redirect("/admin/fotos?erro=falhou");
  const imagem = `fotos/${destino}`;
  const { error: e3 } = await supabase.from("fotos_pratos").update({ imagem, status: "aprovada", motivo_rejeicao: null }).eq("id", id);
  if (e3) {
    await admin.storage.from("fotos").remove([destino]);
    redirect("/admin/fotos?erro=falhou");
  }
  // A primeira foto aprovada vira a imagem da receita.
  await supabase.from("receitas").update({ imagem: urlPublica(imagem) }).eq("id", foto.receita_id).is("imagem", null);
  await admin.storage.from("envios").remove([origem]);
  redirect("/admin/fotos?ok=foto_aprovada");
}

export async function recusarFoto(id: number, form: FormData): Promise<void> {
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 3) redirect("/admin/fotos?erro=motivo");
  const supabase = await exigirModerador();
  const { data: foto } = await supabase.from("fotos_pratos").select("imagem").eq("id", id).eq("status", "pendente").single();
  if (!foto) redirect("/admin/fotos?erro=falhou");
  await supabase.from("fotos_pratos").update({ status: "rejeitada", motivo_rejeicao: motivo.slice(0, 500) }).eq("id", id);
  if (foto.imagem.startsWith("envios/")) await supabase.storage.from("envios").remove([foto.imagem.slice("envios/".length)]);
  redirect("/admin/fotos?ok=foto_recusada");
}
