import { test, expect } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { JPEG_TESTE } from "./apoio/imagem";

// O servidor de testes roda com IA_SIMULADA=1 (playwright.config.ts): a "leitura" devolve sempre a
// receita fixa de src/lib/ia/simulada.ts, sem chamar IA nenhuma.

const foto = { name: "pagina.jpg", mimeType: "image/jpeg", buffer: JPEG_TESTE };

test("foto da página preenche o formulário e a receita vai para revisão com origem câmera", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  await entrar(page, u.email, u.senha);
  await page.goto("/adicionar");
  await page.getByLabel("📷 Fotografar página").setInputFiles(foto);

  await expect(page.getByLabel("Nome da receita")).toHaveValue("Bolo de fubá da vovó", { timeout: 20_000 });
  await expect(page.getByText(/Não achamos no cadastro: erva-doce selvagem\./)).toBeVisible();
  await expect(page.getByText("Confira os campos destacados.")).toBeVisible();
  await expect(page.getByLabel("Porções")).toHaveClass(/incerto/);
  await expect(page.getByLabel("Quantidade de fubá")).toHaveValue("2");
  await expect(page.getByLabel("Passo 1", { exact: true })).toHaveValue("Bata os ovos com o açúcar até clarear.");

  await page.getByRole("button", { name: "Enviar para revisão" }).click();
  await expect(page).toHaveURL(/\/perfil\?enviada=1/);
  await expect(page.getByText("Bolo de fubá da vovó").first()).toBeVisible();

  const admin = clienteAdmin();
  const { data: r } = await admin.from("receitas").select("id, status, origem, imagem_original, campos_incertos")
    .eq("autor_id", u.id).single();
  expect(r).toMatchObject({ status: "pendente", origem: "camera", campos_incertos: ["ingredientes", "porcoes"] }); // "ingredientes": há sugestão pendente
  expect(r!.imagem_original).toMatch(new RegExp(`^envios/${u.id}/scan-[0-9a-f-]+\\.jpg$`));
  const { data: sug } = await admin.from("receita_ingredientes").select("nome_sugerido").eq("receita_id", r!.id).not("nome_sugerido", "is", null);
  expect(sug).toEqual([{ nome_sugerido: "erva-doce selvagem" }]);
  const { count } = await admin.from("extracoes_camera").select("id", { count: "exact", head: true }).eq("usuario_id", u.id);
  expect(count).toBe(1);
});

test("passou do limite diário: avisa e não registra nova leitura", async ({ page }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  const admin = clienteAdmin();
  const { error } = await admin.from("extracoes_camera").insert(Array.from({ length: 10 }, () => ({ usuario_id: u.id })));
  if (error) throw error;
  await entrar(page, u.email, u.senha);
  await page.goto("/adicionar");
  await page.getByLabel("📷 Fotografar página").setInputFiles(foto);
  await expect(page.getByRole("alert").filter({ hasText: /limite de 10 leituras/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel("Nome da receita")).toHaveValue("");
  const { count } = await admin.from("extracoes_camera").select("id", { count: "exact", head: true }).eq("usuario_id", u.id);
  expect(count).toBe(10);
});
