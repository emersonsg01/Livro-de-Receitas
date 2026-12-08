import { test, expect } from "@playwright/test";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

test("primeiro acesso obriga troca e rejeita reuso (Review Focus 5)", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ precisaTrocarSenha: true, perfilCompleto: true, papel: "admin" });
  await entrar(page, u.email, u.senha);
  await expect(page).toHaveURL(/\/trocar-senha/);
  await expect(page.getByRole("heading", { name: "Crie uma nova senha" })).toBeVisible();
  await page.goto("/perfil"); // tentativa de pular
  await expect(page).toHaveURL(/\/trocar-senha/);
  await page.reload(); // recarregar mantém o portão
  await expect(page).toHaveURL(/\/trocar-senha/);

  await page.getByLabel("Senha atual").fill(u.senha);
  await page.getByLabel("Nova senha", { exact: true }).fill(u.senha);
  await page.getByLabel("Confirme a nova senha").fill(u.senha);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText("A nova senha precisa ser diferente da atual.")).toBeVisible();

  await page.getByLabel("Senha atual").fill("errada-123456");
  await page.getByLabel("Nova senha", { exact: true }).fill("outra-senha-forte-1");
  await page.getByLabel("Confirme a nova senha").fill("outra-senha-forte-1");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText("Senha atual incorreta.")).toBeVisible();

  await page.getByLabel("Senha atual").fill(u.senha);
  await page.getByLabel("Nova senha", { exact: true }).fill("outra-senha-forte-1");
  await page.getByLabel("Confirme a nova senha").fill("outra-senha-forte-1");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page).toHaveURL("http://localhost:3000/");
  await page.goto("/perfil"); // sessão segue válida
  await expect(page).toHaveURL(/\/perfil$/);
});

test("confirmação diferente é recusada", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ precisaTrocarSenha: true, perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.getByLabel("Senha atual").fill(u.senha);
  await page.getByLabel("Nova senha", { exact: true }).fill("outra-senha-forte-1");
  await page.getByLabel("Confirme a nova senha").fill("outra-senha-forte-2");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByText("As senhas não coincidem.")).toBeVisible();
});

test("admin vê o link de moderação no cabeçalho; usuário comum não", async ({ browser }) => {
  for (const [papel, visivel] of [["admin", true], ["usuario", false]] as const) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    const u = await criarUsuarioConfirmado({ perfilCompleto: true, papel });
    await entrar(page, u.email, u.senha);
    await expect(page.getByRole("link", { name: "Moderação" })).toHaveCount(visivel ? 1 : 0);
    await expect(page.getByRole("link", { name: "Meu perfil" })).toBeVisible();
    await ctx.close();
  }
});
