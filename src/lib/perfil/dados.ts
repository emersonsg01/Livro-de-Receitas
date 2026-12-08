import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";

export async function listarPaises(supabase: SupabaseClient<Database>) {
  const { data } = await supabase.from("paises").select("codigo, nome").order("nome");
  return (data ?? []).map((p) => ({ codigo: p.codigo.trim(), nome: p.nome }));
}
