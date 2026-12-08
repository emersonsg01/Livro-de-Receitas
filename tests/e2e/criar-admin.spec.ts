import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { clienteAdmin } from "./apoio/usuarios";

function rodarScript(email: string, senha?: string) {
  return execFileSync(process.execPath, ["--import", "tsx", "scripts/criar-admin.ts"], {
    env: { ...process.env, ADMIN_EMAIL: email, ADMIN_SENHA_INICIAL: senha ?? "" },
    encoding: "utf8",
    stdio: "pipe",
  });
}

test("admin:criar cria o admin com troca obrigatória e é idempotente", async () => {
  const email = `admin+${Date.now()}@teste.local`;
  rodarScript(email, "senha-inicial-1");
  rodarScript(email, "senha-inicial-1");

  const admin = clienteAdmin();
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const usuarios = data.users.filter((u) => u.email === email);
  expect(usuarios).toHaveLength(1);
  const { data: perfil } = await admin.from("profiles").select("papel, precisa_trocar_senha").eq("user_id", usuarios[0].id).single();
  expect(perfil).toEqual({ papel: "admin", precisa_trocar_senha: true });
});

test("admin:criar recusa rodar sem ADMIN_SENHA_INICIAL", () => {
  expect(() => rodarScript(`admin+${Date.now()}@teste.local`)).toThrow(/ADMIN_SENHA_INICIAL/);
});
