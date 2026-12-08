import { test, expect } from "@playwright/test";

test("visitante que abre /perfil vai para entrar com retorno", async ({ page }) => {
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/entrar\?volta=%2Fperfil$/);
});

test("visitante abre a página inicial normalmente", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("http://localhost:3000/");
});
