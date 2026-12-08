"use server";

import { redirect } from "next/navigation";
import { exigirEstado } from "@/lib/exigir-estado";
import { senhaSchema } from "@/lib/perfil/validacao";
import { traduzirErroAuth } from "@/lib/auth/erros";
import type { EstadoForm } from "@/app/entrar/actions";
import { sessaoDeRecuperacao } from "@/lib/auth/sessao-recuperacao";
import { criarClienteAdmin } from "@/lib/supabase/admin";

/**
 * Troca a senha. Exige a senha atual, exceto quando o usuário chegou pelo link de recuperação
 * (sessão com amr "recovery" de até 15 min, assinada pelo Supabase).
 */
export async function trocarSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const { supabase, usuario } = await exigirEstado("/trocar-senha");
  if (!usuario?.email) redirect("/entrar");

  const recuperacao = await sessaoDeRecuperacao(supabase);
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
  // Só o servidor desliga a troca obrigatória, e só depois de a senha mudar de fato.
  const { error: erroFlag } = await criarClienteAdmin()
    .from("profiles").update({ precisa_trocar_senha: false }).eq("user_id", usuario.id);
  if (erroFlag) return { erro: "Sua senha foi alterada, mas não conseguimos concluir. Tente entrar de novo." };

  if (form.get("origem") === "perfil") return { ok: "Senha alterada." };
  redirect("/");
}
