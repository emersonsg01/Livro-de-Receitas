import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

test("página da receita mostra ingredientes, passos e o prato-mãe", async ({ page }) => {
  await page.goto("/receitas/galinhada");
  await expect(page.getByRole("heading", { level: 1, name: "Galinhada" })).toBeVisible();
  const ingredientes = page.getByRole("list", { name: "Ingredientes" });
  await expect(ingredientes).toContainText("arroz");
  await expect(page.getByRole("list", { name: "Modo de preparo" }).getByRole("listitem").first()).toContainText("Tempere");
  await expect(page.getByRole("link", { name: "Arroz com frango pelo mundo" })).toHaveAttribute("href", "/pratos/arroz-com-frango-pelo-mundo");
});

test("ingrediente opcional tem etiqueta", async ({ page }) => {
  await page.goto("/receitas/galinhada");
  await expect(page.getByRole("listitem").filter({ hasText: "pequi" })).toContainText("opcional");
});

test("receita inexistente dá 404", async ({ page }) => {
  const r = await page.goto("/receitas/nao-existe");
  expect(r?.status()).toBe(404);
});

test("receita pendente dá 404 para visitante (Review Focus 4)", async ({ page }) => {
  const r = await page.goto("/receitas/receita-pendente-exemplo");
  expect(r?.status()).toBe(404);
});

test("moderador vê a receita pendente com aviso", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" });
  await entrar(page, u.email, u.senha);
  await page.goto("/receitas/receita-pendente-exemplo");
  await expect(page.getByText("Aguardando revisão", { exact: true })).toBeVisible();
});

test("receita sem foto mostra a ilustração da categoria, não emoji", async ({ page }) => {
  await page.goto("/receitas/galinhada");
  await expect(page.getByRole("img", { name: "Ilustração de prato principal: Galinhada" })).toBeVisible();
  await expect(page.locator(".receita-foto")).not.toContainText("🍲");
  await page.goto("/explorar");
  await expect(page.locator(".card .foto svg.ilustracao").first()).toBeVisible();
});
