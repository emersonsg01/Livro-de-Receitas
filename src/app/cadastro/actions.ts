"use server";

import { z } from "zod";
import { criarClienteServidor } from "@/lib/supabase/server";
import { traduzirErroAuth } from "@/lib/auth/erros";
import { senhaSchema } from "@/lib/perfil/validacao";
import { origemAtual } from "@/lib/origem";
import type { EstadoForm } from "@/app/entrar/actions";

const cadastroSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido."),
  senha: senhaSchema,
  aceite: z.literal("on", { message: "Você precisa aceitar os Termos e a Política de Privacidade." }),
});

export async function cadastrarComEmail(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const r = cadastroSchema.safeParse({ email: form.get("email"), senha: form.get("senha"), aceite: form.get("aceite") ?? undefined });
  if (!r.success) {
    const ordem = ["aceite", "email", "senha"];
    const issue = [...r.error.issues].sort((a, b) => ordem.indexOf(String(a.path[0])) - ordem.indexOf(String(b.path[0])))[0];
    return { erro: issue.message };
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signUp({
    email: r.data.email,
    password: r.data.senha,
    options: {
      emailRedirectTo: `${await origemAtual()}/`, // o link do e-mail vai para /auth/confirm (template)
      data: { aceite_termos_em: new Date().toISOString() },
    },
  });
  if (error) return { erro: traduzirErroAuth(error) };
  return { ok: "Enviamos um link de confirmação para o seu e-mail." };
}
