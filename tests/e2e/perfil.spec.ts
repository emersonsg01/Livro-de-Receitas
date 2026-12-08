import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

test("tema escolhido acompanha o usuário em outro navegador", async ({ browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });

  const ctx1 = await browser.newContext();
  const p1 = await ctx1.newPage();
  await entrar(p1, u.email, u.senha);
  await p1.getByRole("button", { name: "Escolher tema" }).click();
  await p1.getByRole("menuitemradio", { name: /Açafrão & Páprica/ }).click();
  await expect(p1.locator("html")).toHaveAttribute("data-tema", "especiarias");
  await p1.waitForTimeout(800); // gravação no perfil
  await ctx1.close();

  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await entrar(p2, u.email, u.senha);
  await p2.goto("/");
  await expect(p2.locator("html")).toHaveAttribute("data-tema", "especiarias");
  await ctx2.close();
});

test("perfil permite editar a cidade", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await expect(page.getByLabel("Cidade")).toHaveValue("Belo Horizonte");
  await page.getByLabel("Cidade").selectOption({ label: "Uberlândia" });
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(page.getByText("Perfil salvo.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Cidade")).toHaveValue("Uberlândia");
});

test("sair encerra a sessão", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/entrar/);
});
