import { test, expect, type Page } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";

async function entrarModerador(page: Page) {
  const m = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" });
  await entrar(page, m.email, m.senha);
  return m;
}

test("usuário comum não entra no painel", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/admin/receitas");
  await expect(page).toHaveURL("http://localhost:3000/");
});

test("painel mostra contagens e a fila tem a pendente do seed", async ({ page }) => {
  await entrarModerador(page);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Moderação" })).toBeVisible();
  await expect(page.getByText("Receitas pendentes")).toBeVisible();
  await page.getByRole("navigation", { name: "Painel" }).getByRole("link", { name: "Receitas" }).click();
  await expect(page.getByRole("link", { name: "Bolo de fubá (aguardando revisão)" })).toBeVisible();
});

test("recusar exige motivo; com motivo sai da fila e o autor vê o motivo", async ({ page, browser }) => {
  const autor = await criarUsuarioConfirmado({ perfilCompleto: true });
  const r = await criarReceita({ autorId: autor.id, status: "pendente" });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${r.id}`);
  await page.getByRole("button", { name: "Recusar" }).click();
  await expect(page.getByText("Escreva o motivo (pelo menos 3 letras).")).toBeVisible();
  await page.getByLabel("Motivo da recusa").fill("Faltam as quantidades");
  await page.getByRole("button", { name: "Recusar" }).click();
  await expect(page).toHaveURL(/\/admin\/receitas\?/);
  await expect(page.getByRole("status").filter({ hasText: "Receita recusada." })).toBeVisible();

  const p2 = await browser.newPage();
  await entrar(p2, autor.email, autor.senha);
  await p2.goto("/perfil");
  await expect(p2.getByText("Motivo: Faltam as quantidades")).toBeVisible();
  await p2.close();
});

test("aprovar publica a receita para visitantes", async ({ page, browser }) => {
  const r = await criarReceita({ autorId: null, status: "pendente" });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${r.id}`);
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receita aprovada." })).toBeVisible();
  const v = await browser.newPage();
  const resp = await v.goto(`/receitas/${r.slug}`);
  expect(resp?.status()).toBe(200);
  await v.close();
});

test("aprovar uma edição troca o conteúdo da original", async ({ page }) => {
  const autor = await criarUsuarioConfirmado({ perfilCompleto: true });
  const orig = await criarReceita({ autorId: autor.id, titulo: `Torta original ${Date.now()}` });
  const rev = await criarReceita({ autorId: autor.id, status: "pendente", titulo: `${orig.titulo} revista`, revisaoDe: orig.id });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${rev.id}`);
  await expect(page.getByText(`Edição de ${orig.titulo}`)).toBeVisible();
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receita aprovada." })).toBeVisible();
  await page.goto(`/receitas/${orig.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${orig.titulo} revista`);
});

test("aprovação em lote só leva as sem campos incertos (Review Focus 4)", async ({ page }) => {
  const lote = 900000 + Math.floor(Math.random() * 90000);
  await criarReceita({ autorId: null, status: "pendente", lote, titulo: `Lote A ${lote}` });
  await criarReceita({ autorId: null, status: "pendente", lote, titulo: `Lote B ${lote}` });
  await criarReceita({ autorId: null, status: "pendente", lote, titulo: `Lote C ${lote}`, incertos: ["quantidade"] });
  await entrarModerador(page);
  await page.goto(`/admin/receitas?lote=${lote}`);
  await page.getByRole("button", { name: "Aprovar importadas sem campos incertos (2)" }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toContainText("Aprovar 2 receitas?");
  await dialogo.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 receitas aprovadas." })).toBeVisible();
  await expect(page.getByRole("link", { name: `Lote C ${lote}` })).toBeVisible();
  await expect(page.getByRole("link", { name: `Lote A ${lote}` })).toHaveCount(0);
});

test("ligar a um prato-mãe e criar prato novo", async ({ page }) => {
  const r = await criarReceita({ autorId: null, status: "aprovada", titulo: `Flan da vovó ${Date.now()}` });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${r.id}`);
  await page.getByLabel("Prato-mãe").selectOption({ label: "Pudins e flans" });
  await page.getByRole("button", { name: "Ligar ao prato" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receita ligada ao prato." })).toBeVisible();
  await page.goto("/pratos/pudins-e-flans");
  await expect(page.getByRole("link", { name: new RegExp(r.titulo) }).first()).toBeVisible();

  const r2 = await criarReceita({ autorId: null, status: "pendente" });
  await page.goto(`/admin/receitas/${r2.id}`);
  const nome = `Prato novo ${Date.now()}`;
  await page.getByLabel("Nome do prato novo").fill(nome);
  await page.getByRole("button", { name: "Criar prato e ligar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receita ligada ao prato." })).toBeVisible();
  const { data: rec } = await clienteAdmin().from("receitas").select("prato_id").eq("id", r2.id).single();
  const { data: prato } = await clienteAdmin().from("pratos").select("nome").eq("id", rec!.prato_id!).single();
  expect(prato!.nome).toBe(nome);
});

test("juntar duas pendentes", async ({ page }) => {
  const a = await criarReceita({ autorId: null, status: "pendente", titulo: `Parte um ${Date.now()}`, passos: ["Primeiro passo."] });
  const b = await criarReceita({ autorId: null, status: "pendente", titulo: `Parte dois ${Date.now()}`, passos: ["Segundo passo."], ingredientes: ["gergelim", "louro"] });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${a.id}`);
  await page.getByLabel("Número da outra receita").fill(String(b.id));
  await page.getByRole("button", { name: "Juntar receitas" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Receitas juntadas." })).toBeVisible();
  await expect(page.getByRole("list", { name: "Modo de preparo" }).getByRole("listitem")).toHaveCount(2);
  const { count } = await clienteAdmin().from("receitas").select("id", { count: "exact", head: true }).eq("id", b.id);
  expect(count).toBe(0);
});

test("moderador edita a receita pendente", async ({ page }) => {
  const r = await criarReceita({ autorId: null, status: "pendente", titulo: `Para editar ${Date.now()}` });
  await entrarModerador(page);
  await page.goto(`/admin/receitas/${r.id}`);
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Nome da receita").fill(`${r.titulo} corrigida`);
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Alterações salvas." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`${r.titulo} corrigida`);
});
