import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ehSessaoDeRecuperacao } from "@/lib/auth/recuperacao";

/** Lê a claim `amr` verificada da sessão atual. */
export async function sessaoDeRecuperacao(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  return ehSessaoDeRecuperacao(data?.claims?.amr);
}
