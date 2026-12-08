import { test, expect, type Page } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { FONTE_E2E } from "./apoio/receitas";
import { JPEG_TESTE } from "./apoio/imagem";

async function entrarComo(page: Page, papel: "moderador" | "admin") {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true, papel });
  await entrar(page, u.email, u.senha);
  return u;
}

/** Semeia o que o importador gravaria: um lote "e2e" com uma página concluída (1 receita) e uma com erro. */
async function semearLote() {
  const admin = clienteAdmin();
  const marca = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const titulo = `Moqueca importada ${marca}`;
  const sugestao = `ingrediente teste ${marca}`;
  const recorte = `recortes/e2e-${marca}-1.jpg`;
  const { error: eUp } = await admin.storage.from("scans").upload(recorte, JPEG_TESTE, { contentType: "image/jpeg" });
  if (eUp) throw eUp;
  const { data: lote } = await admin.from("lotes").insert({ livro: FONTE_E2E }).select("id").single();
  const { data: imps } = await admin.from("importacoes").insert([
    { lote_id: lote!.id, arquivo: "p1.jpg", pagina: 1, hash: `ok-${marca}`, status: "processando", tokens_entrada: 3000, tokens_saida: 1500, erro: null },
    { lote_id: lote!.id, arquivo: "p2.jpg", pagina: 1, hash: `erro-${marca}`, status: "erro", tokens_entrada: 0, tokens_saida: 0, erro: "A IA se recusou a ler esta página." },
  ]).select("id, arquivo");
  const impOk = imps!.find((i) => i.arquivo === "p1.jpg")!.id;
  const { data: ovo } = await admin.from("ingredientes").select("id").eq("nome", "ovo").single();
  const { error } = await admin.rpc("gravar_importacao", {
    imp: impOk,
    receitas: [{
      titulo, pais_codigo: "BR", tipo: "salgado", categoria: "prato_principal", passos: ["Refogue tudo.", "Cozinhe por 20 minutos."],
      fonte: FONTE_E2E, imagem_sugerida: `scans/${recorte}`, campos_incertos: [],
      ingredientes: [{ ingrediente_id: ovo!.id, quantidade: 2 }, { nome_sugerido: sugestao, quantidade: 1, unidade: "colher" }],
    }],
  });
  if (error) throw error;
  const { data: r } = await admin.from("receitas").select("id, slug").eq("titulo", titulo).single();
  return { lote: lote!.id, titulo, sugestao, receita: r! };
}

test("moderador vê o lote e o erro, resolve a sugestão e aprova com a foto recortada", async ({ page }) => {
  const s = await semearLote();
  await entrarComo(page, "moderador");
  await page.goto("/admin/importacoes");
  await expect(page.getByRole("heading", { name: "Importações" })).toBeVisible();
  await expect(page.getByText(/^IA (ativa|configurada):/)).toBeVisible();
  const linha = page.getByRole("row").filter({ has: page.getByRole("link", { name: "Ver receitas", exact: false }) })
    .filter({ hasText: `#${s.lote}` });
  await expect(linha).toContainText("2"); // páginas
  await expect(page.getByText("A IA se recusou a ler esta página.")).toBeVisible();

  await page.goto(`/admin/receitas/${s.receita.id}`);
  await expect(page.getByRole("heading", { name: "Ingredientes sugeridos pela IA" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto do prato sugerida" })).toBeVisible();
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page.getByText("Resolva os ingredientes sugeridos antes de aprovar.")).toBeVisible();

  await page.getByRole("button", { name: `Criar ingrediente “${s.sugestao}”` }).click();
  await expect(page.getByText("Sugestão resolvida.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ingredientes sugeridos pela IA" })).toHaveCount(0);
  await page.getByRole("button", { name: "Aprovar" }).click();
  await expect(page).toHaveURL(/\/admin\/receitas\?ok=aprovada/);

  const { data: r } = await clienteAdmin().from("receitas").select("imagem, status").eq("id", s.receita.id).single();
  expect(r!.status).toBe("aprovada");
  // Mesma convenção das fotos aprovadas: receitas.imagem guarda a URL pública do bucket "fotos".
  expect(r!.imagem).toMatch(new RegExp(`/storage/v1/object/public/fotos/receitas/${s.receita.id}\\.jpg$`));
  await page.goto(`/receitas/${s.receita.slug}`);
  await expect(page.getByText(`Adaptado de ${FONTE_E2E}`)).toBeVisible();
  const foto = page.locator(`img[src*="receitas/${s.receita.id}.jpg"]`).first();
  await expect(foto).toBeVisible();
});

test("descartar a foto sugerida", async ({ page }) => {
  const s = await semearLote();
  await entrarComo(page, "moderador");
  await page.goto(`/admin/receitas/${s.receita.id}`);
  await page.getByRole("button", { name: "Descartar foto" }).click();
  await expect(page.getByText("Foto sugerida descartada.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Foto do prato sugerida" })).toHaveCount(0);
});

test("ligar sugestão a um ingrediente existente", async ({ page }) => {
  const s = await semearLote();
  await entrarComo(page, "moderador");
  await page.goto(`/admin/receitas/${s.receita.id}`);
  await page.getByLabel(`Ligar “${s.sugestao}” a`).selectOption({ label: "milho" });
  await page.getByRole("button", { name: "Ligar a existente" }).click();
  await expect(page.getByText("Sugestão resolvida.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Ingredientes" })).toContainText("milho");
});

test("admin marca o livro como não importar; moderador não vê o botão", async ({ page, browser }) => {
  await semearLote();
  await clienteAdmin().from("livros_bloqueados").delete().eq("livro", FONTE_E2E);
  await entrarComo(page, "admin");
  await page.goto("/admin/importacoes");
  const livro = page.getByRole("listitem").filter({ hasText: FONTE_E2E });
  await livro.getByRole("button", { name: "Não importar" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: FONTE_E2E }).getByRole("button", { name: "Voltar a importar" })).toBeVisible();

  const outra = await browser.newPage();
  await entrarComo(outra, "moderador");
  await outra.goto("/admin/importacoes");
  const item = outra.getByRole("listitem").filter({ hasText: FONTE_E2E });
  await expect(item).toContainText("não importar");
  await expect(item.getByRole("button")).toHaveCount(0);
  await outra.close();
  await clienteAdmin().from("livros_bloqueados").delete().eq("livro", FONTE_E2E);
});
