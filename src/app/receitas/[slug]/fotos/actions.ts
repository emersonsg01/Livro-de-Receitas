"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";
import { MSG_BLOQUEADO } from "@/lib/receitas/acoes-envio";

/**
 * Registra a foto que o navegador já subiu para envios/<uid>/<uuid>.jpg (a política do bucket
 * garante a pasta do dono, o tamanho e o tipo). A foto entra como pendente.
 */
export async function registrarFoto(receitaId: number, caminho: string, legenda: string): Promise<{ erro?: string }> {
  const supabase = await criarClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { erro: "Entre na sua conta para enviar fotos." };
  const re = new RegExp(`^${user.id}/[0-9a-f-]{36}\.jpg$`);
  if (!re.test(caminho) || !Number.isInteger(receitaId)) return { erro: "Envio inválido." };
  const { data: bloq } = await supabase.rpc("eh_bloqueado");
  if (bloq) {
    await supabase.storage.from("envios").remove([caminho]);
    return { erro: MSG_BLOQUEADO };
  }
  const { error } = await supabase.from("fotos_pratos").insert({
    receita_id: receitaId, usuario_id: user.id, imagem: `envios/${caminho}`,
    legenda: legenda.trim().slice(0, 140) || null, status: "pendente",
  });
  if (error) {
    await supabase.storage.from("envios").remove([caminho]);
    return { erro: "Não foi possível registrar a foto. Tente de novo." };
  }
  revalidatePath("/receitas/[slug]", "page");
  return {};
}
