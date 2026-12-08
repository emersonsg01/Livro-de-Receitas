import { createHmac } from "node:crypto";
import { test, expect } from "@playwright/test";
import { clienteAdmin } from "./apoio/usuarios";

// Mesmo segredo do webServer em playwright.config.ts.
const SEGREDO = "e2e-meta-segredo";
const b64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");
function assinar(payload: object, segredo = SEGREDO) {
  const corpo = b64url(JSON.stringify(payload));
  return `${b64url(createHmac("sha256", segredo).update(corpo).digest())}.${corpo}`;
}

test("página pública de exclusão de dados mostra as instruções", async ({ page }) => {
  await page.goto("/exclusao-de-dados");
  await expect(page.getByRole("heading", { level: 1, name: "Exclusão de dados" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Perfil › Excluir minha conta" })).toHaveAttribute("href", "/perfil/excluir");
});

test("código inventado não vira confirmação", async ({ page }) => {
  await page.goto("/exclusao-de-dados?codigo=abcdefabcdefabcdef000000");
  await expect(page.getByRole("status").filter({ hasText: "Código de pedido não encontrado" })).toBeVisible();
});

test("callback da Meta: assinatura inválida dá 400; válida devolve URL e código que a página confirma", async ({ request, page }) => {
  const ruim = await request.post("/api/meta/exclusao-de-dados", { form: { signed_request: assinar({ algorithm: "HMAC-SHA256", user_id: "1" }, "outro") } });
  test.skip(ruim.status() === 503, "servidor de dev aberto sem META_APP_SECRET; rode com META_APP_SECRET=e2e-meta-segredo");
  expect(ruim.status()).toBe(400);

  const resp = await request.post("/api/meta/exclusao-de-dados", { form: { signed_request: assinar({ algorithm: "HMAC-SHA256", user_id: "555000111" }) } });
  expect(resp.status()).toBe(200);
  const corpo = (await resp.json()) as { url: string; confirmation_code: string };
  expect(corpo.confirmation_code).toMatch(/^[0-9a-f]{24}$/);
  expect(corpo.url.endsWith(`/exclusao-de-dados?codigo=${corpo.confirmation_code}`)).toBe(true);

  await page.goto(new URL(corpo.url).pathname + new URL(corpo.url).search);
  await expect(page.getByRole("status").filter({ hasText: `Pedido ${corpo.confirmation_code} recebido` })).toBeVisible();
  await clienteAdmin().from("pedidos_exclusao").delete().eq("codigo", corpo.confirmation_code);
});
