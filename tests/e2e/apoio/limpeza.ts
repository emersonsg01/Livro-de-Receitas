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
}
