import "server-only";
import { redirect } from "next/navigation";
import { destinoPortao } from "@/lib/portoes";
import { lerEstadoUsuario } from "@/lib/estado-usuario";
import { criarClienteServidor } from "@/lib/supabase/server";

/**
 * Aplica os mesmos portões do proxy dentro de server actions e páginas
 * (o proxy não cobre chamadas diretas de actions). Redireciona se necessário.
 */
export async function exigirEstado(caminho: string) {
  const supabase = await criarClienteServidor();
  const r = await lerEstadoUsuario(supabase);
  const destino = destinoPortao(r.estado, caminho);
  if (destino) redirect(destino);
  return { supabase, ...r };
}
