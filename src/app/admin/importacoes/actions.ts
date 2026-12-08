"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

/** Marca (ou desmarca) um livro como "não importar". Só o admin; o banco confere de novo. */
export async function definirLivro(livro: string, bloquear: boolean): Promise<void> {
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("definir_livro_bloqueado", { livro, bloquear });
  redirect(`/admin/importacoes?${error ? "erro=livro" : "ok=livro"}`);
}
