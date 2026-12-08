"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { CATEGORIAS_INGREDIENTE, type CategoriaIngrediente } from "@/lib/receitas/ingredientes";

const categoria = (v: FormDataEntryValue | null): CategoriaIngrediente =>
  (CATEGORIAS_INGREDIENTE as readonly string[]).includes(String(v)) ? (String(v) as CategoriaIngrediente) : "outros";

async function idPorNome(nome: string): Promise<number | null> {
  if (!nome.trim()) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("ingredientes").select("id").eq("nome", nome.trim().toLowerCase()).maybeSingle();
  return data?.id ?? null;
}

export async function criarIngrediente(form: FormData): Promise<void> {
  const nome = String(form.get("nome") ?? "").trim().toLowerCase();
  if (nome.length < 2) redirect("/admin/ingredientes?erro=ing_nome");
  const supabase = await criarClienteServidor();
  const { error } = await supabase.from("ingredientes").insert({ nome: nome.slice(0, 80), categoria: categoria(form.get("categoria")) });
  if (error) redirect(`/admin/ingredientes?erro=${error.code === "23505" ? "ing_dup" : "falhou"}`);
  redirect(`/admin/ingredientes?q=${encodeURIComponent(nome)}&ok=ing_criado`);
}

export async function salvarIngrediente(id: number, form: FormData): Promise<void> {
  const supabase = await criarClienteServidor();
  const nomePai = String(form.get("pai") ?? "");
  let paiId: number | null = null;
  if (nomePai.trim()) {
    paiId = await idPorNome(nomePai);
    // Família inválida: inexistente, ele mesmo ou um descendente (subir pela cadeia de pais não pode chegar nele).
    let atual = paiId;
    for (let i = 0; atual != null && i < 30; i++) {
      if (atual === id) redirect(`/admin/ingredientes/${id}?erro=ing_pai`);
      const { data } = await supabase.from("ingredientes").select("pai_id").eq("id", atual).single();
      atual = data?.pai_id ?? null;
    }
    if (paiId == null) redirect(`/admin/ingredientes/${id}?erro=ing_pai`);
  }
  const sinonimos = [...new Set(String(form.get("sinonimos") ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))].slice(0, 30);
  const { error } = await supabase.from("ingredientes").update({
    sinonimos, pai_id: paiId, basico: form.get("basico") === "1", categoria: categoria(form.get("categoria")),
  }).eq("id", id);
  redirect(`/admin/ingredientes/${id}?${error ? "erro=falhou" : "ok=ing_salvo"}`);
}

export async function mesclarIngrediente(id: number, form: FormData): Promise<void> {
  const manter = await idPorNome(String(form.get("manter") ?? ""));
  if (manter == null) redirect(`/admin/ingredientes/${id}?erro=ing_mescla`);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("mesclar_ingredientes", { manter, remover: id });
  if (error) redirect(`/admin/ingredientes/${id}?erro=ing_mescla`);
  redirect("/admin/ingredientes?ok=ing_mesclado");
}
