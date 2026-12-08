import { test, expect } from "@playwright/test";

test("índice lista os pratos com o número de variações", async ({ page }) => {
  await page.goto("/pratos");
  const cartao = page.getByRole("link", { name: /Arroz com frango pelo mundo/ });
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText("6 variações");
});

test("página do prato agrupa por continente e tem mapa com pinos", async ({ page }) => {
  await page.goto("/pratos/arroz-com-frango-pelo-mundo");
  await expect(page.getByRole("heading", { level: 1, name: /Arroz com frango pelo mundo/ })).toBeVisible();
  for (const c of ["América do Sul", "Europa", "Ásia", "África"]) {
    await expect(page.getByRole("heading", { level: 2, name: new RegExp(c) })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: /Paella valenciana/ }).first()).toBeVisible();
  const mapa = page.getByRole("region", { name: "Mapa das variações" });
  await expect(mapa.getByRole("link", { name: /Galinhada/ })).toHaveAttribute("href", "/receitas/galinhada");
});

test("prato inexistente dá 404", async ({ page }) => {
  const r = await page.goto("/pratos/nao-existe");
  expect(r?.status()).toBe(404);
});
