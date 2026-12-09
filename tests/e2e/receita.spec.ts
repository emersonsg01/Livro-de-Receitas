import { test, expect } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";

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
  // receita própria do teste, sem foto (as do acervo ganharam fotos do Commons)
  const r = await criarReceita({ autorId: null, titulo: `Sem foto e2e ${Date.now()}` });
  await page.goto(`/receitas/${r.slug}`);
  await expect(page.getByRole("img", { name: `Ilustração de prato principal: ${r.titulo}` })).toBeVisible();
  await expect(page.locator(".receita-foto")).not.toContainText("🍲");
  await page.goto(`/explorar?termo=${encodeURIComponent(r.titulo)}`);
  await expect(page.locator(".card").filter({ hasText: r.titulo }).locator(".foto svg.ilustracao")).toBeVisible();
});

test("foto de capa vinda do Commons mostra o crédito com autor, licença e fonte", async ({ page }) => {
  const r = await criarReceita({ autorId: null });
  await clienteAdmin().from("receitas").update({
    imagem: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/Exemplo.jpg/800px-Exemplo.jpg",
    imagem_credito: { autor: "Maria Silva", licenca: "CC BY-SA 2.0", licenca_url: "https://creativecommons.org/licenses/by-sa/2.0", fonte_url: "https://commons.wikimedia.org/wiki/File:Exemplo.jpg" },
  }).eq("id", r.id);
  await page.goto(`/receitas/${r.slug}`);
  const credito = page.locator(".credito-foto");
  await expect(credito).toContainText("Foto: Maria Silva");
  await expect(credito.getByRole("link", { name: "CC BY-SA 2.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/2.0");
  const fonte = credito.getByRole("link", { name: "Wikimedia Commons" });
  await expect(fonte).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Exemplo.jpg");
  await expect(fonte).toHaveAttribute("rel", "noopener noreferrer");
});
