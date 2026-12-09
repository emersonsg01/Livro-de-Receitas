import { test, expect, type Page } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";
import { JPEG_TESTE } from "./apoio/imagem";

async function entrarComo(page: Page, papel: "moderador" | "admin") {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true, papel });
  await entrar(page, u.email, u.senha);
  return u;
}

async function fotoPendente(legenda: string) {
  const admin = clienteAdmin();
  const autor = await criarUsuarioConfirmado({ perfilCompleto: true });
  const r = await criarReceita({ autorId: null, titulo: `Receita com foto ${Date.now()}` });
  const caminho = `${autor.id}/${crypto.randomUUID()}.jpg`;
  const { error } = await admin.storage.from("envios").upload(caminho, JPEG_TESTE, { contentType: "image/jpeg" });
  if (error) throw error;
  const { data } = await admin.from("fotos_pratos").insert({ receita_id: r.id, usuario_id: autor.id, imagem: `envios/${caminho}`, legenda, status: "pendente" }).select("id").single();
  return { receita: r, fotoId: data!.id, caminho };
}

test("aprovar foto publica na galeria com URL pública", async ({ page, browser }) => {
  const legenda = `Foto aprovada ${Date.now()}`;
  const f = await fotoPendente(legenda);
  await entrarComo(page, "moderador");
  await page.goto("/admin/fotos");
  const cartao = page.getByRole("listitem").filter({ hasText: legenda });
  await cartao.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Foto aprovada." })).toBeVisible();

  const v = await browser.newPage();
  await v.goto(`/receitas/${f.receita.slug}`);
  const img = v.getByRole("region", { name: "Fotos de quem fez" }).getByRole("img", { name: legenda });
  await expect(img).toBeVisible();
  expect(await img.getAttribute("src")).toContain("/storage/v1/object/public/fotos/");
  expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  // a primeira foto aprovada vira a imagem da receita
  await expect(v.getByRole("img", { name: `Foto de ${f.receita.titulo}` })).toBeVisible();
  await v.close();
  const { data } = await clienteAdmin().storage.from("envios").list(f.caminho.split("/")[0]);
  expect((data ?? []).some((o) => f.caminho.endsWith(o.name))).toBe(false);
});

test("recusar foto com motivo tira da fila", async ({ page }) => {
  const legenda = `Foto recusada ${Date.now()}`;
  await fotoPendente(legenda);
  await entrarComo(page, "moderador");
  await page.goto("/admin/fotos");
  const cartao = page.getByRole("listitem").filter({ hasText: legenda });
  await cartao.getByLabel("Motivo").fill("Foto fora de foco");
  await cartao.getByRole("button", { name: "Recusar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Foto recusada." })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: legenda })).toHaveCount(0);
});

test("criar ingrediente e mesclar em mandioca", async ({ page }) => {
  const nome = `aipim teste ${Date.now()}`;
  await entrarComo(page, "moderador");
  await page.goto("/admin/ingredientes");
  await page.getByLabel("Nome do ingrediente novo").fill(nome);
  await page.getByRole("button", { name: "Criar ingrediente" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ingrediente criado." })).toBeVisible();
  await page.getByLabel("Buscar ingrediente").fill(nome);
  await page.getByRole("button", { name: "Buscar" }).click();
  const linha = page.getByRole("row").filter({ hasText: nome });
  await linha.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Mesclar em").fill("mandioca");
  await page.getByRole("button", { name: "Mesclar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ingredientes mesclados." })).toBeVisible();

  await page.goto("/explorar");
  await page.getByRole("combobox", { name: "Ingredientes que você tem" }).fill(nome);
  await expect(page.getByRole("option", { name: `${nome} → mandioca` })).toBeVisible();
});

test("editar sinônimos e família de um ingrediente", async ({ page }) => {
  const nome = `ingrediente teste ${Date.now()}`;
  await clienteAdmin().from("ingredientes").insert({ nome });
  await entrarComo(page, "moderador");
  await page.goto(`/admin/ingredientes?q=${encodeURIComponent(nome)}`);
  await page.getByRole("row").filter({ hasText: nome }).getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Sinônimos (separados por vírgula)").fill("apelido um, apelido dois");
  await page.getByLabel("Família (pai)").fill("queijo");
  await page.getByRole("button", { name: "Salvar ingrediente" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Ingrediente salvo." })).toBeVisible();
  const { data } = await clienteAdmin().from("ingredientes").select("sinonimos, pai:pai_id(nome)").eq("nome", nome).single();
  expect(data!.sinonimos).toEqual(["apelido um", "apelido dois"]);
});

test("admin promove a moderador e bloqueia; moderador só lê", async ({ page, browser }) => {
  const alvo = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrarComo(page, "admin");
  await page.goto(`/admin/usuarios?q=${encodeURIComponent(alvo.email)}`);
  const linha = page.getByRole("row").filter({ hasText: alvo.email });
  await linha.getByRole("button", { name: "Tornar moderador" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Usuário atualizado." })).toBeVisible();

  const p2 = await browser.newPage();
  await entrar(p2, alvo.email, alvo.senha);
  await p2.goto("/");
  await expect(p2.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Moderação" })).toBeVisible();
  await p2.goto("/admin/usuarios");
  await expect(p2.getByRole("button", { name: "Tornar moderador" })).toHaveCount(0);
  await expect(p2.getByRole("button", { name: "Bloquear" })).toHaveCount(0);
  await p2.close();

  await page.getByRole("row").filter({ hasText: alvo.email }).getByRole("button", { name: "Bloquear" }).click();
  await expect(page.getByRole("row").filter({ hasText: alvo.email }).getByText("Bloqueado")).toBeVisible();
  const { data } = await clienteAdmin().from("profiles").select("papel, bloqueado").eq("user_id", alvo.id).single();
  expect(data).toEqual({ papel: "moderador", bloqueado: true });
});

test("moderador bloqueado perde o menu e as páginas de moderação", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "moderador" });
  const { error } = await clienteAdmin().from("profiles").update({ bloqueado: true }).eq("user_id", u.id);
  if (error) throw error;
  await entrar(page, u.email, u.senha);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Moderação" })).toHaveCount(0);
  await page.goto("/admin/fotos");
  await expect(page).toHaveURL(/\/$/);
});
