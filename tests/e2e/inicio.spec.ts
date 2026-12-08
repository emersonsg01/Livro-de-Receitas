import { test, expect } from "@playwright/test";
test("página inicial abre", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Livro de Receitas/);
});

test("busca do topo leva ao explorar com o ingrediente", async ({ page }) => {
  await page.goto("/");
  const campo = page.getByRole("combobox", { name: "Seus ingredientes" });
  await expect(campo).toBeEnabled();
  await campo.fill("frango");
  await page.getByRole("option", { name: "frango", exact: true }).click();
  await page.getByRole("button", { name: "Ver receitas →" }).click();
  await expect(page).toHaveURL(/\/explorar\?ing=\d+/);
});

test("início mostra pratos pelo mundo, números e receitas recentes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("A busca por ingredientes chega em breve.")).toHaveCount(0);
  const pratos = page.getByRole("region", { name: "Um prato, muitas histórias" });
  await expect(pratos.getByRole("link", { name: /Arroz com frango pelo mundo/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "ver todos →" })).toHaveAttribute("href", "/pratos");
  const numero = await page.getByTestId("num-receitas").textContent();
  expect(Number((numero ?? "0").replace(/\D/g, ""))).toBeGreaterThanOrEqual(20);
  await expect(page.getByRole("region", { name: "Receitas recentes" }).getByRole("link").first()).toBeVisible();
});
