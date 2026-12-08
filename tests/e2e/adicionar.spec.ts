import { test, expect, type Page } from "@playwright/test";
import { criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { bloquear, criarReceita } from "./apoio/receitas";

async function escolherIngrediente(page: Page, texto: string, opcao: string) {
  const campo = page.getByRole("combobox", { name: "Ingredientes da receita" });
  await campo.fill(texto);
  await page.getByRole("option", { name: opcao, exact: true }).click();
}

async function preencherBasico(page: Page, titulo: string) {
  await page.getByLabel("Nome da receita").fill(titulo);
  await page.getByLabel("País").selectOption("BR");
  await page.locator("label").filter({ hasText: /^Salgado$/ }).click();
  await page.getByLabel("Categoria").selectOption("prato_principal");
  await escolherIngrediente(page, "milho", "milho");
  await escolherIngrediente(page, "ovo", "ovo");
  await page.getByLabel("Quantidade de milho").fill("2");
  await page.getByLabel("Unidade de milho").fill("xícaras");
  await page.getByLabel("Passo 1", { exact: true }).fill("Misture o milho com os ovos.");
  await page.getByRole("button", { name: "＋ Passo" }).click();
  await page.getByLabel("Passo 2", { exact: true }).fill("Asse por 30 minutos.");
}

test("visitante é levado ao login", async ({ page }) => {
  await page.goto("/adicionar");
  await expect(page).toHaveURL(/\/entrar\?volta=%2Fadicionar/);
});

test("usuário envia receita e ela fica pendente (invisível ao público)", async ({ page, browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/adicionar");
  await expect(page.getByRole("heading", { name: "Adicionar receita" })).toBeVisible();
  const titulo = `Cuscuz de teste e2e ${Date.now()}`;
  await preencherBasico(page, titulo);
  await page.getByRole("button", { name: "Enviar para revisão" }).click();
  await expect(page).toHaveURL(/\/perfil\?enviada=1/);
  await expect(page.getByText("Receita enviada para revisão")).toBeVisible();

  const visitante = await browser.newPage();
  await visitante.goto(`/explorar?termo=${encodeURIComponent(titulo)}`);
  await expect(visitante.getByRole("region", { name: "Resultados" }).getByRole("link", { name: new RegExp(titulo) })).toHaveCount(0);
  await visitante.close();
});

test("erro de validação mantém o que foi digitado", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/adicionar");
  await page.getByLabel("Nome da receita").fill("Bolo sem nada");
  await page.getByLabel("País").selectOption("BR");
  await page.locator("label").filter({ hasText: /^Doce$/ }).click();
  await page.getByLabel("Categoria").selectOption("sobremesa");
  await page.getByRole("button", { name: "Enviar para revisão" }).click();
  await expect(page.getByText("Adicione pelo menos um ingrediente.")).toBeVisible();
  await expect(page.getByLabel("Nome da receita")).toHaveValue("Bolo sem nada");
});

test("autor edita receita aprovada; a versão publicada só muda após a revisão", async ({ page, browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  const r = await criarReceita({ autorId: u.id, titulo: `Feijoada do autor ${Date.now()}`, ingredientes: ["gergelim", "louro"] });
  await entrar(page, u.email, u.senha);
  await page.goto(`/receitas/${r.slug}`);
  await page.getByRole("link", { name: "Editar receita" }).click();
  await expect(page.getByLabel("Nome da receita")).toHaveValue(r.titulo);
  await expect(page.getByLabel("Quantidade de gergelim")).toBeVisible();
  await page.getByLabel("Nome da receita").fill(`${r.titulo} melhorada`);
  await page.getByRole("button", { name: "Enviar edição para revisão" }).click();
  await expect(page).toHaveURL(/\/perfil\?enviada=1/);

  await page.goto(`/receitas/${r.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(r.titulo);
  await expect(page.getByText("Sua edição está aguardando revisão")).toBeVisible();

  const visitante = await browser.newPage();
  await visitante.goto(`/receitas/${r.slug}`);
  await expect(visitante.getByRole("heading", { level: 1 })).toHaveText(r.titulo);
  await expect(visitante.getByText("Sua edição está aguardando revisão")).toHaveCount(0);
  await expect(visitante.getByRole("link", { name: "Editar receita" })).toHaveCount(0);
  await visitante.close();
});

test("outro usuário não abre a edição de receita alheia (Review Focus 2)", async ({ page }) => {
  const dono = await criarUsuarioConfirmado({ perfilCompleto: true });
  const r = await criarReceita({ autorId: dono.id });
  const outro = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, outro.email, outro.senha);
  const resp = await page.goto(`/receitas/${r.slug}/editar`);
  expect(resp?.status()).toBe(404);
});

test("visitante sem login na edição vai para o login (sem erro 500)", async ({ page }) => {
  const dono = await criarUsuarioConfirmado({ perfilCompleto: true });
  const r = await criarReceita({ autorId: dono.id });
  const resp = await page.goto(`/receitas/${r.slug}/editar`);
  expect(resp?.status()).toBe(200);
  await expect(page).toHaveURL(/\/entrar\?volta=/);
});

test("usuário bloqueado vê o aviso ao enviar", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await bloquear(u.id);
  await entrar(page, u.email, u.senha);
  await page.goto("/adicionar");
  await preencherBasico(page, `Bloqueada ${Date.now()}`);
  await page.getByRole("button", { name: "Enviar para revisão" }).click();
  await expect(page.getByText("Sua conta está bloqueada para envios. Fale com a moderação.")).toBeVisible();
});
