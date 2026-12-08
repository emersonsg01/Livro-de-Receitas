import { test, expect } from "@playwright/test";
import { linkDeConfirmacao } from "./apoio/mailpit";

test("cadastro por e-mail confirma e leva a completar perfil", async ({ page }) => {
  const email = `teste+${Date.now()}@teste.local`;
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByLabel(/Li e aceito os Termos de Uso e a Política de Privacidade/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Enviamos um link de confirmação para o seu e-mail.")).toBeVisible();
  await page.goto(await linkDeConfirmacao(email));
  await expect(page).toHaveURL(/\/completar-perfil/);
});

test("cadastro sem aceitar termos não envia", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill("x@teste.local");
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Você precisa aceitar os Termos e a Política de Privacidade.")).toBeVisible();
});

test("senha curta é recusada no cadastro", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill("y@teste.local");
  await page.getByLabel("Senha").fill("123");
  await page.getByLabel(/Li e aceito/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("A senha precisa ter pelo menos 8 caracteres.")).toBeVisible();
});

test("entrar mostra os três caminhos", async ({ page }) => {
  await page.goto("/entrar");
  await expect(page.getByRole("button", { name: "Continuar com Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar com Facebook" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
});

test("termos e privacidade são públicos", async ({ page }) => {
  await page.goto("/termos");
  await expect(page.getByRole("heading", { level: 1, name: "Termos de Uso" })).toBeVisible();
  await page.goto("/privacidade");
  await expect(page.getByRole("heading", { level: 1, name: "Política de Privacidade" })).toBeVisible();
});
