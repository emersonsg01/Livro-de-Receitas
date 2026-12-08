import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

test("perfil incompleto não acessa /perfil direto (Review Focus 1)", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/completar-perfil/);
});

test("menor de 13 é bloqueado com mensagem", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("Nome", { exact: true }).fill("Bia");
  await page.getByLabel("Sobrenome").fill("Teste");
  await page.getByLabel("Data de nascimento").fill("2020-01-01");
  await page.getByLabel("País").selectOption({ label: "Brasil" });
  await page.getByLabel("Estado").selectOption({ label: "Minas Gerais" });
  await page.getByLabel("Cidade").selectOption({ label: "Belo Horizonte" });
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page.getByText("É preciso ter pelo menos 13 anos para criar uma conta.")).toBeVisible();
});

test("perfil completo leva à página inicial", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("Nome", { exact: true }).fill("Bia");
  await page.getByLabel("Sobrenome").fill("Teste");
  await page.getByLabel("Data de nascimento").fill("1990-05-10");
  await page.getByLabel("País").selectOption({ label: "Brasil" });
  await page.getByLabel("Estado").selectOption({ label: "Minas Gerais" });
  await page.getByLabel("Cidade").selectOption({ label: "Belo Horizonte" });
  await page.getByRole("button", { name: "Salvar e continuar" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
});

test("país sem estados no catálogo aceita texto livre", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("País").selectOption({ label: "Antártida" });
  await expect(page.getByRole("textbox", { name: "Estado" })).toBeVisible();
});
