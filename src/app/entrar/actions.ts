"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { traduzirErroAuth } from "@/lib/auth/erros";
import { caminhoSeguro } from "@/lib/caminho-seguro";
import { origemAtual } from "@/lib/origem";
import { lerEstadoUsuario } from "@/lib/estado-usuario";
import { destinoPortao } from "@/lib/portoes";

export type EstadoForm = { erro?: string; ok?: string };

const emailSchema = z.string().trim().email("Informe um e-mail válido.");

export async function entrarComEmail(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = emailSchema.safeParse(form.get("email"));
  const senha = String(form.get("senha") ?? "");
  if (!email.success) return { erro: email.error.issues[0].message };
  if (!senha) return { erro: "Informe a senha." };

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: email.data, password: senha });
  if (error) return { erro: traduzirErroAuth(error) };
  // O redirect de server action não passa pelo proxy: aplica os portões aqui.
  const volta = caminhoSeguro(form.get("volta"));
  const { estado } = await lerEstadoUsuario(supabase);
  redirect(destinoPortao(estado, volta) ?? volta);
}

export async function entrarComProvedor(form: FormData): Promise<void> {
  const provedor = form.get("provedor");
  if (provedor !== "google" && provedor !== "facebook") return;
  const supabase = await criarClienteServidor();
  const volta = caminhoSeguro(form.get("volta"));
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provedor,
    options: { redirectTo: `${await origemAtual()}/auth/callback?volta=${encodeURIComponent(volta)}` },
  });
  if (error || !data.url) redirect(`/entrar?erro=provedor`);
  redirect(data.url);
}

export async function recuperarSenha(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { erro: email.error.issues[0].message };
  const supabase = await criarClienteServidor();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${await origemAtual()}/trocar-senha`, // o link do e-mail vai para /auth/confirm (template)
  });
  // Mesma resposta exista ou não a conta (não revela e-mails cadastrados).
  return { ok: "Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha." };
}
