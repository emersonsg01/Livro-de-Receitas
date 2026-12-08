import "server-only";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { errosPorCampo, lerFormReceita, paraPayload, receitaSchema } from "@/lib/receitas/envio";
import type { EstadoReceita } from "@/components/receitas/FormReceita";

export const MSG_BLOQUEADO = "Sua conta está bloqueada para envios. Fale com a moderação.";

/** Traduz os erros do banco no envio de receita. */
export function mensagemErroEnvio(e: { code?: string; message?: string }): string {
  if (e.message?.includes("bloqueado")) return MSG_BLOQUEADO;
  if (e.code === "23505") return "Já existe uma edição desta receita aguardando revisão.";
  if (e.code === "42501") return "Você não pode editar esta receita.";
  return "Não foi possível enviar agora. Tente de novo em instantes.";
}

/** Valida e envia (nova ou edição); em caso de sucesso redireciona para o perfil. */
export async function enviarOuEditar(form: FormData, revisaoDe?: number): Promise<EstadoReceita> {
  const r = receitaSchema.safeParse(lerFormReceita(form));
  if (!r.success) return { erro: "Confira os campos destacados.", campos: errosPorCampo(r.error) };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("enviar_receita", { dados: paraPayload(r.data, revisaoDe) as never });
  if (error) return { erro: mensagemErroEnvio(error) };
  redirect("/perfil?enviada=1");
}
