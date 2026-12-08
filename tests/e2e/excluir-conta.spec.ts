import { test, expect } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";
import { JPEG_TESTE } from "./apoio/imagem";

test("usuário exclui a própria conta: sai, perde o acesso e só as aprovadas ficam, sem autor", async ({ page }) => {
  const admin = clienteAdmin();
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  const aprovada = await criarReceita({ autorId: u.id, status: "aprovada" });
  const pendente = await criarReceita({ autorId: u.id, status: "pendente" });
  const caminho = `${u.id}/${crypto.randomUUID()}.jpg`;
  const { error: eUp } = await admin.storage.from("envios").upload(caminho, JPEG_TESTE, { contentType: "image/jpeg" });
  expect(eUp).toBeNull();
  const { error: eFoto } = await admin.from("fotos_pratos").insert({ receita_id: aprovada.id, usuario_id: u.id, imagem: `envios/${caminho}`, status: "pendente" });
  expect(eFoto).toBeNull();
  // foto já aprovada, que virou a capa da receita
  const publica = `${aprovada.id}/${crypto.randomUUID()}.jpg`;
  expect((await admin.storage.from("fotos").upload(publica, JPEG_TESTE, { contentType: "image/jpeg" })).error).toBeNull();
  await admin.from("fotos_pratos").insert({ receita_id: aprovada.id, usuario_id: u.id, imagem: `fotos/${publica}`, status: "aprovada" });
  const urlCapa = admin.storage.from("fotos").getPublicUrl(publica).data.publicUrl;
  await admin.from("receitas").update({ imagem: urlCapa }).eq("id", aprovada.id);

  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  await page.getByRole("link", { name: "Excluir minha conta" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Excluir minha conta" })).toBeVisible();
  await page.getByLabel("Para confirmar, digite EXCLUIR").fill("excluir");
  await page.getByRole("button", { name: "Excluir minha conta para sempre" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Digite EXCLUIR" })).toBeVisible();

  await page.getByLabel("Para confirmar, digite EXCLUIR").fill("EXCLUIR");
  await page.getByRole("button", { name: "Excluir minha conta para sempre" }).click();
  await page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("conta") === "excluida");
  await expect(page.getByRole("status").filter({ hasText: "Sua conta foi excluída" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();

  // a aprovada continua pública, com "autor removido"; o resto sumiu
  await page.goto(`/receitas/${aprovada.slug}`);
  await expect(page.getByText("autor removido")).toBeVisible();
  const { data: rs } = await admin.from("receitas").select("id, autor_id").in("id", [aprovada.id, pendente.id]);
  expect(rs).toEqual([{ id: aprovada.id, autor_id: null }]);
  const { data: capa } = await admin.from("receitas").select("imagem").eq("id", aprovada.id).single();
  expect(capa!.imagem).toBeNull();
  const { data: naPasta } = await admin.storage.from("fotos").list(String(aprovada.id));
  expect((naPasta ?? []).map((o) => o.name)).not.toContain(publica.split("/")[1]);
  const { count } = await admin.from("fotos_pratos").select("id", { count: "exact", head: true }).eq("receita_id", aprovada.id);
  expect(count).toBe(0);
  const { data: restantes } = await admin.storage.from("envios").list(u.id);
  expect(restantes ?? []).toHaveLength(0);
  const { data: perfil } = await admin.from("profiles").select("user_id").eq("user_id", u.id).maybeSingle();
  expect(perfil).toBeNull();

  // o login não funciona mais
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(u.email);
  await page.getByLabel("Senha").fill(u.senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.locator("p.erro[role=alert]")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/entrar");
});

test("perfil incompleto também pode excluir a conta; admin não vê o formulário", async ({ page, browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: false });
  await entrar(page, u.email, u.senha);
  await page.goto("/perfil/excluir");
  await expect(page.getByLabel("Para confirmar, digite EXCLUIR")).toBeVisible();

  const a = await criarUsuarioConfirmado({ perfilCompleto: true, papel: "admin" });
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await entrar(p2, a.email, a.senha);
  await p2.goto("/perfil/excluir");
  await expect(p2.getByText("A conta do administrador não pode ser excluída por aqui.")).toBeVisible();
  await expect(p2.getByLabel("Para confirmar, digite EXCLUIR")).toHaveCount(0);
  await ctx.close();
});
