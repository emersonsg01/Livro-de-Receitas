import { test, expect } from "@playwright/test";
import { linkDeConfirmacao } from "./apoio/mailpit";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";

// Links de e-mail precisam funcionar em outro navegador/aparelho (ex.: app de e-mail do celular).

test("link de confirmação do cadastro funciona em outro navegador", async ({ page, browser }) => {
  const email = `outro+${Date.now()}@teste.local`;
  await page.goto("/cadastro");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-forte-123");
  await page.getByLabel(/Li e aceito os Termos de Uso e a Política de Privacidade/).check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Enviamos um link de confirmação para o seu e-mail.")).toBeVisible();

  const outro = await browser.newContext();
  const p2 = await outro.newPage();
  await p2.goto(await linkDeConfirmacao(email));
  await expect(p2).toHaveURL(/\/completar-perfil/);
  await outro.close();
});

test("link de recuperação funciona em outro navegador e dispensa a senha atual", async ({ page, browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/enviamos um link para criar uma nova senha/)).toBeVisible();

  const outro = await browser.newContext();
  const p2 = await outro.newPage();
  await p2.goto(await linkDeConfirmacao(u.email));
  await expect(p2).toHaveURL(/\/trocar-senha/);
  await expect(p2.getByLabel("Senha atual")).toHaveCount(0);
  await p2.getByLabel("Nova senha", { exact: true }).fill("nova-senha-forte-1");
  await p2.getByLabel("Confirme a nova senha").fill("nova-senha-forte-1");
  await p2.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(p2).toHaveURL("http://localhost:3000/");
  await outro.close();

  const terceiro = await browser.newContext();
  const p3 = await terceiro.newPage();
  await entrar(p3, u.email, "nova-senha-forte-1");
  await expect(p3).toHaveURL("http://localhost:3000/");
  await terceiro.close();
});

test("login normal continua exigindo a senha atual para trocar", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await expect(page.getByLabel("Senha atual")).toBeVisible();
});
