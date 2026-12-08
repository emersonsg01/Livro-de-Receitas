import { test, expect } from "@playwright/test";
import { clienteAdmin, criarUsuarioConfirmado, entrar } from "./apoio/usuarios";
import { criarReceita } from "./apoio/receitas";

test("meus envios mostra status e motivo; outro usuário não vê", async ({ page, browser }) => {
  const u = await criarUsuarioConfirmado({ perfilCompleto: true });
  const sufixo = Date.now();
  await criarReceita({ autorId: u.id, status: "pendente", titulo: `Pendente ${sufixo}` });
  const aprovada = await criarReceita({ autorId: u.id, status: "aprovada", titulo: `Aprovada ${sufixo}` });
  await criarReceita({ autorId: u.id, status: "rejeitada", titulo: `Recusada ${sufixo}`, motivo: "Faltam as quantidades" });
  await criarReceita({ autorId: u.id, status: "pendente", titulo: `Aprovada ${sufixo} v2`, revisaoDe: aprovada.id });
  await clienteAdmin().from("fotos_pratos").insert({ receita_id: aprovada.id, usuario_id: u.id, imagem: `envios/${u.id}/x.jpg`, status: "pendente", legenda: `Foto ${sufixo}` });

  await entrar(page, u.email, u.senha);
  await page.goto("/perfil");
  const envios = page.getByRole("region", { name: "Meus envios" });
  await expect(envios.getByRole("listitem").filter({ hasText: `Pendente ${sufixo}` }).getByText("Aguardando revisão")).toBeVisible();
  await expect(envios.getByRole("listitem").filter({ hasText: `Recusada ${sufixo}` }).getByText("Recusada", { exact: true })).toBeVisible();
  await expect(envios.getByText("Motivo: Faltam as quantidades")).toBeVisible();
  await expect(envios.getByRole("link", { name: `Aprovada ${sufixo}`, exact: true })).toBeVisible();
  await expect(envios.getByText(`Edição de Aprovada ${sufixo}`)).toBeVisible();
  await envios.getByRole("tab", { name: "Fotos" }).click();
  await expect(envios.getByRole("listitem").filter({ hasText: `Foto ${sufixo}` }).getByText("Aguardando revisão")).toBeVisible();

  const outro = await criarUsuarioConfirmado({ perfilCompleto: true });
  const p2 = await browser.newPage();
  await entrar(p2, outro.email, outro.senha);
  await p2.goto("/perfil");
  await expect(p2.getByText(`Pendente ${sufixo}`)).toHaveCount(0);
  await expect(p2.getByRole("region", { name: "Meus envios" }).getByText("Você ainda não enviou receitas.")).toBeVisible();
  await p2.close();
});
