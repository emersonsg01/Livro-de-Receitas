/**
 * Cria (ou garante) a conta de administrador.
 * Uso: npm run admin:criar
 * Lê ADMIN_SENHA_INICIAL (obrigatória) e ADMIN_EMAIL (opcional) do ambiente ou de .env.local.
 * Idempotente: se a conta já existe, só garante o papel admin — não mexe na senha
 * nem na troca obrigatória, para não desfazer uma senha que o admin já trocou.
 */
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const EMAIL_PADRAO = "emerson_souza.goncalves@outlook.com";

function lerEnv(nome: string): string | undefined {
  if (process.env[nome] !== undefined) return process.env[nome];
  if (!existsSync(".env.local")) return undefined;
  const linha = readFileSync(".env.local", "utf8").split(/\r?\n/).find((l) => l.startsWith(`${nome}=`));
  return linha?.slice(nome.length + 1).trim();
}

function falhar(msg: string): never {
  console.error(`Erro: ${msg}`);
  process.exit(1);
}

async function main() {
  const senha = lerEnv("ADMIN_SENHA_INICIAL");
  if (!senha) falhar("defina ADMIN_SENHA_INICIAL (em .env.local ou no ambiente).");
  if (senha.length < 6) falhar("ADMIN_SENHA_INICIAL precisa ter pelo menos 6 caracteres (exigência do Supabase).");
  const url = lerEnv("NEXT_PUBLIC_SUPABASE_URL") ?? falhar("NEXT_PUBLIC_SUPABASE_URL ausente.");
  const chave = lerEnv("SUPABASE_SERVICE_ROLE_KEY") ?? falhar("SUPABASE_SERVICE_ROLE_KEY ausente.");
  const email = (lerEnv("ADMIN_EMAIL") || EMAIL_PADRAO).toLowerCase();

  const admin = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: lista, error: erroLista } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (erroLista) falhar(erroLista.message);
  const existente = lista.users.find((u) => u.email?.toLowerCase() === email);

  if (existente) {
    const { error } = await admin.from("profiles").update({ papel: "admin" }).eq("user_id", existente.id);
    if (error) falhar(error.message);
    console.log(`Admin já existia (${email}); papel admin garantido. Senha não alterada.`);
    return;
  }

  const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !data.user) falhar(error?.message ?? "falha ao criar usuário");
  const { error: erroPerfil } = await admin
    .from("profiles")
    .update({
      papel: "admin",
      precisa_trocar_senha: true,
      nome: "Emerson",
      sobrenome: "de Souza Gonçalves",
      pais_codigo: "BR",
      aceite_termos_em: new Date().toISOString(),
    })
    .eq("user_id", data.user.id);
  if (erroPerfil) falhar(erroPerfil.message);
  console.log(`Admin criado (${email}). A troca de senha será exigida no primeiro acesso.`);
}

main().catch((e) => falhar(e instanceof Error ? e.message : String(e)));
