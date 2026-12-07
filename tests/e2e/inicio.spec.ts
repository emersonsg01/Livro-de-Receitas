import { test, expect } from "@playwright/test";
test("página inicial abre", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Livro de Receitas/);
});
