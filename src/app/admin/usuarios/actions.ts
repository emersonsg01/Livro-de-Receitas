"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";

export async function definirUsuario(alvo: string, papel: "usuario" | "moderador", bloquear: boolean, q: string): Promise<void> {
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("definir_usuario", { alvo, novo_papel: papel, bloquear });
  const busca = q ? `q=${encodeURIComponent(q)}&` : "";
  redirect(`/admin/usuarios?${busca}${error ? "erro=usuario" : "ok=usuario"}`);
}
