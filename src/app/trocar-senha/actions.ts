"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { exigirEstado } from "@/lib/exigir-estado";
import { senhaSchema } from "@/lib/perfil/validacao";
import { traduzirErroAuth } from "@/lib/auth/erros";
import type { EstadoForm } from "@/app/entrar/actions";

/**
 * Troca a senha. Exige a senha atual, exceto quando o usuário chegou pelo link de recuperação
 * (cookie lr-recuperacao, válido por 15 min).
 */
export async function trocarSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { supabase, usuario } = await exigirEstado("/trocar-senha");
  if (!usuario?.email) redirect("/entrar");

  const jar = await cookies();
  const recuperacao = jar.get("lr-recuperacao")?.value === "1";
  const atual = String(form.get("senhaAtual") ?? "");
  const nova = String(form.get("novaSenha") ?? "");
  const confirmacao = String(form.get("confirmacao") ?? "");

  const v = senhaSchema.safeParse(nova);
  if (!v.success) return { erro: v.error.issues[0].message };
  if (nova !== confirmacao) return { erro: "As senhas não coincidem." };
  if (!recuperacao) {
    if (!atual) return { erro: "Informe a senha atual." };
    if (atual === nova) return { erro: "A nova senha precisa ser diferente da atual." };
    const { error } = await supabase.auth.signInWithPassword({ email: usuario.email, password: atual });
    if (error) return { erro: "Senha atual incorreta." };
  }

  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) return { erro: traduzirErroAuth(error) };
  await supabase.rpc("marcar_senha_trocada");
  jar.delete("lr-recuperacao");

  if (form.get("origem") === "perfil") return { ok: "Senha alterada." };
  redirect("/");
}
