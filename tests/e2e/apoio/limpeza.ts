import { clienteAdmin } from "./usuarios";
import { FONTE_E2E } from "./receitas";

/** Antes de cada execução: apaga os dados de teste deixados pela anterior (o banco local é compartilhado). */
export default async function limpar() {
  const admin = clienteAdmin();
  await admin.from("receitas").delete().eq("fonte", FONTE_E2E);
  await admin.from("lotes").delete().eq("livro", FONTE_E2E);
  await admin.from("receitas").delete().like("titulo", "Cuscuz de teste e2e%");
  await admin.from("receitas").delete().like("titulo", "Bloqueada %");
  await admin.from("pratos").delete().like("nome", "Prato novo %");
  await admin.from("ingredientes").delete().like("nome", "ingrediente teste %");
  await admin.from("livros_bloqueados").delete().eq("livro", FONTE_E2E);
  // Recortes "foto sugerida" semeados pelos testes de importação.
  const { data: recortes } = await admin.storage.from("scans").list("recortes", { limit: 1000, search: "e2e-" });
  const nomes = (recortes ?? []).filter((o) => o.name.startsWith("e2e-")).map((o) => `recortes/${o.name}`);
  if (nomes.length) await admin.storage.from("scans").remove(nomes);
}
