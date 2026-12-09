import { test, expect, type Page } from "@playwright/test";
import { clienteAdmin } from "./apoio/usuarios";

async function idIngrediente(nome: string): Promise<number> {
  const { data } = await clienteAdmin().from("ingredientes").select("id").eq("nome", nome).single();
  return data!.id;
}

const resultados = (page: Page) => page.getByRole("region", { name: "Resultados" });

test("sinônimo no seletor vira o canônico e busca (Review Focus 1)", async ({ page }) => {
  await page.goto("/explorar");
  const campo = page.getByRole("combobox", { name: "Ingredientes que você tem" });
  await campo.fill("aipim");
  await page.getByRole("option", { name: "aipim → mandioca" }).click();
  await expect(page.getByRole("button", { name: "Remover mandioca" })).toBeVisible();
  await expect(page.getByRole("listbox", { name: "Sugestões de ingredientes" })).toHaveCount(0);
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/ing=\d+/);
  // Só mandioca: nenhuma receita falta até 2 itens; o estado vazio oferece ampliar a busca
  await page.getByRole("link", { name: "Mostrar receitas que pedem mais ingredientes" }).click();
  await expect(resultados(page).getByRole("link", { name: "Escondidinho de mandioca" })).toBeVisible();
});

test("com ingredientes, ordena pela porcentagem e mostra o que falta", async ({ page }) => {
  const frango = await idIngrediente("frango");
  const arroz = await idIngrediente("arroz");
  await page.goto(`/explorar?ing=${frango},${arroz}&faltando=10`);
  await expect(resultados(page).getByRole("link", { name: "Galinhada" })).toBeVisible();
  const textos = await resultados(page).locator(".porcentagem").allTextContents();
  const nums = textos.map((t) => parseInt(t, 10));
  expect(nums.length).toBeGreaterThan(1);
  expect([...nums].sort((a, b) => b - a)).toEqual(nums);
  await expect(resultados(page).getByText(/Falta:/).first()).toBeVisible();
});

test("sem parâmetros lista receitas sem porcentagem (Review Focus 2)", async ({ page }) => {
  await page.goto("/explorar");
  await expect(resultados(page).getByRole("link").first()).toBeVisible();
  await expect(resultados(page).locator(".porcentagem")).toHaveCount(0);
});

test("filtro de tipo doce", async ({ page }) => {
  await page.goto("/explorar?tipo=doce");
  const etiquetas = await resultados(page).locator(".etiqueta").allTextContents();
  expect(etiquetas.length).toBeGreaterThan(0);
  expect(etiquetas.every((e) => e === "doce")).toBe(true);
});

test("nome com erro de digitação", async ({ page }) => {
  await page.goto("/explorar?termo=galinhda");
  await expect(resultados(page).getByRole("link", { name: "Galinhada" })).toBeVisible();
});

test("parâmetros inválidos não quebram (Review Focus 3)", async ({ page }) => {
  const r = await page.goto("/explorar?ing=abc&faltando=-5&tipo=xyz&pais=zz&pagina=-1");
  expect(r?.status()).toBe(200);
  await expect(resultados(page).getByRole("link").first()).toBeVisible();
});

test("sem resultados mostra estado vazio", async ({ page }) => {
  await page.goto("/explorar?termo=zzzzqqqq");
  await expect(page.getByText("Nenhuma receita encontrada com esses filtros.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Limpar filtros" })).toHaveAttribute("href", "/explorar");
});

test("filtros do painel funcionam sem JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto("/explorar");
  await page.getByLabel("Tipo").getByText("Doce").click();
  await page.getByRole("button", { name: "Buscar" }).click();
  await expect(page).toHaveURL(/tipo=doce/);
  await ctx.close();
});

test("'Qualquer' inclui receitas que pedem mais de 10 ingredientes além dos marcados", async ({ page }) => {
  const cardamomo = await idIngrediente("cardamomo");
  await page.goto(`/explorar?ing=${cardamomo}&faltando=10`);
  await expect(resultados(page).getByRole("link", { name: /Biryani/ })).toBeVisible();
});

test("o cartão anuncia a porcentagem e o que falta para leitores de tela", async ({ page }) => {
  const frango = await idIngrediente("frango");
  await page.goto(`/explorar?ing=${frango}&faltando=10`);
  await expect(resultados(page).getByRole("link", { name: /Galinhada.*Falta:/ })).toBeVisible();
});

test("depois de escolher um ingrediente, o foco continua no campo", async ({ page }) => {
  await page.goto("/explorar");
  const campo = page.getByRole("combobox", { name: "Ingredientes que você tem" });
  await campo.fill("arroz");
  await page.getByRole("option", { name: "arroz", exact: true }).click();
  await expect(page).toHaveURL(/ing=\d+/);
  await expect(page.getByRole("button", { name: "Remover arroz" })).toBeVisible();
  await expect(campo).toBeFocused();
});

test("\"Mais receitas\" acrescenta: a página 2 mostra também os da primeira", async ({ page }) => {
  await page.goto("/explorar?pagina=2");
  expect(await page.locator(".grade .card").count()).toBeGreaterThan(24);
});

test("ingrediente desconhecido na URL é ignorado em vez de zerar a busca", async ({ page }) => {
  await page.goto("/explorar?ing=99999999");
  await expect(page.locator(".grade .card").first()).toBeVisible();
});

test("página além do fim volta para a primeira", async ({ page }) => {
  await page.goto("/explorar?termo=galinhada&pagina=40");
  await expect(page).toHaveURL(/termo=galinhada/);
  await expect(page).not.toHaveURL(/pagina=40/);
  await expect(page.locator(".grade .card").first()).toBeVisible();
});

test("% no nome é literal, não curinga que traz tudo", async ({ page }) => {
  await page.goto("/explorar?termo=%25");
  await expect(page.getByText("Nenhuma receita encontrada com esses filtros.")).toBeVisible();
});
