import { test, expect } from "@playwright/test";

test("modo escuro do sistema aplica antes da pintura", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("html")).toHaveAttribute("data-modo", "escuro");
  await ctx.close();
});

test("tema escolhido persiste após recarregar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Escolher tema" }).click();
  await page.getByRole("menuitemradio", { name: /Ervas Frescas/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "ervas");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "ervas");
});

test("botão sol/lua alterna o modo e persiste", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "light" });
  const page = await ctx.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "Alternar modo claro/escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-modo", "escuro");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-modo", "escuro");
  await ctx.close();
});

test("rodapé tem a assinatura com link em nova aba", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Tesseract Studio / Emerson de Souza Gonçalves" });
  await expect(link).toHaveAttribute("href", "https://portifolio-henna-omega.vercel.app/");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
});
