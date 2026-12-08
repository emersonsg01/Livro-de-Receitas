import { test, expect } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";
import { JPEG_TESTE } from "./apoio/imagem";

test("visitante que clica em 'Eu fiz!' vai para o login", async ({ page }) => {
  const r = await criarReceita({ autorId: null });
  await page.goto(`/receitas/${r.slug}`);
  await page.getByRole("link", { name: "📸 Eu fiz! Enviar foto" }).click();
  await page.waitForURL(/\/entrar/);
  expect(page.url()).toContain(`volta=%2Freceitas%2F${r.slug}`);
});

test("usuário envia foto; ela fica privada até a revisão (Review Focus 3)", async ({ page, browser, request }) => {
  const r = await criarReceita({ autorId: null });
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto(`/receitas/${r.slug}`);
  await page.getByRole("button", { name: "📸 Eu fiz! Enviar foto" }).click();
  await page.getByLabel("Foto do prato").setInputFiles({ name: "prato.jpg", mimeType: "image/jpeg", buffer: JPEG_TESTE });
  await page.getByLabel("Legenda (opcional)").fill("Minha versão de domingo");
  await page.getByRole("button", { name: "Enviar foto", exact: true }).click();
  await expect(page.getByText("Foto enviada! Ela aparece aqui depois da revisão.")).toBeVisible();
  await page.reload();
  const galeria = page.getByRole("region", { name: "Fotos de quem fez" });
  await expect(galeria.getByText("Aguardando revisão")).toBeVisible();

  const { data: foto } = await clienteAdmin().from("fotos_pratos").select("imagem, status").eq("receita_id", r.id).single();
  expect(foto!.status).toBe("pendente");
  expect(foto!.imagem).toMatch(new RegExp(`^envios/${u.id}/`));

  const visitante = await browser.newPage();
  await visitante.goto(`/receitas/${r.slug}`);
  await expect(visitante.getByRole("region", { name: "Fotos de quem fez" }).getByRole("img")).toHaveCount(0);
  await visitante.close();

  const base = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
  const caminho = foto!.imagem.replace(/^envios\//, "");
  expect((await request.get(`${base}/storage/v1/object/public/envios/${caminho}`)).ok()).toBe(false);
  expect((await request.get(`${base}/storage/v1/object/public/fotos/${caminho}`)).ok()).toBe(false);
});

test("arquivo que não é imagem é recusado com mensagem", async ({ page }) => {
  const r = await criarReceita({ autorId: null });
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto(`/receitas/${r.slug}`);
  await page.getByRole("button", { name: "📸 Eu fiz! Enviar foto" }).click();
  await page.getByLabel("Foto do prato").setInputFiles({ name: "nota.txt", mimeType: "text/plain", buffer: Buffer.from("oi") });
  await page.getByRole("button", { name: "Enviar foto", exact: true }).click();
  await expect(page.getByText("Envie uma foto em JPG, PNG ou WebP.")).toBeVisible();
});
