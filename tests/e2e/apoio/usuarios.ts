import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";

function env(nome: string): string {
  if (process.env[nome]) return process.env[nome]!;
  const linha = readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${nome}=`));
  if (!linha) throw new Error(`${nome} ausente em .env.local`);
  return linha.slice(nome.length + 1).trim();
}

export function clienteAdmin() {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type Opcoes = { perfilCompleto?: boolean; precisaTrocarSenha?: boolean; papel?: "usuario" | "moderador" | "admin" };

/** Cria um usuário de teste já confirmado (via service role). Senha gerada aqui, só para o teste. */
export async function criarUsuarioConfirmado(op: Opcoes = {}): Promise<{ id: string; email: string; senha: string }> {
  const admin = clienteAdmin();
  const email = `e2e+${Date.now()}-${Math.random().toString(36).slice(2, 8)}@teste.local`;
  const senha = `teste-${Math.random().toString(36).slice(2, 12)}`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("falha ao criar usuário");
  const id = data.user.id;
  const completo = op.perfilCompleto
    ? { nome: "Teste", sobrenome: "E2E", data_nascimento: "1990-05-10", pais_codigo: "BR", estado: "Minas Gerais", cidade: "Belo Horizonte", aceite_termos_em: new Date().toISOString() }
    : { aceite_termos_em: new Date().toISOString() };
  const { error: e2 } = await admin
    .from("profiles")
    .update({ ...completo, papel: op.papel ?? "usuario", precisa_trocar_senha: op.precisaTrocarSenha ?? false })
    .eq("user_id", id);
  if (e2) throw e2;
  return { id, email, senha };
}

export async function entrar(page: Page, email: string, senha: string) {
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/entrar"));
}
