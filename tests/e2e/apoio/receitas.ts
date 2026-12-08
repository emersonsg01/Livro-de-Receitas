import { clienteAdmin } from "./usuarios";

/** Marca as receitas criadas pelos testes (apagadas no início de cada execução). */
export const FONTE_E2E = "e2e";

type Opcoes = {
  autorId: string | null; titulo?: string; status?: "pendente" | "aprovada" | "rejeitada";
  lote?: number; incertos?: string[]; revisaoDe?: number; motivo?: string; passos?: string[]; ingredientes?: string[]; origem?: "usuario" | "livro" | "camera";
};

/** Cria uma receita direto no banco (service role) para os testes. */
export async function criarReceita(op: Opcoes): Promise<{ id: number; slug: string; titulo: string }> {
  const admin = clienteAdmin();
  const titulo = op.titulo ?? `Receita e2e ${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  // lote_id aponta para lotes (Fase 4): cria o lote do teste se ainda não existir.
  if (op.lote != null) await admin.from("lotes").upsert({ id: op.lote, livro: FONTE_E2E });
  const { data: br } = await admin.from("paises").select("id").eq("codigo", "BR").single();
  const { data, error } = await admin.from("receitas").insert({
    titulo, tipo: "salgado", categoria: "prato_principal", autor_id: op.autorId, status: op.status ?? "aprovada",
    pais_id: br!.id, lote_id: op.lote ?? null, origem: op.origem ?? (op.lote != null ? "livro" : "usuario"), campos_incertos: op.incertos ?? [], revisao_de: op.revisaoDe ?? null,
    motivo_rejeicao: op.motivo ?? null, passos: op.passos ?? ["Misture tudo.", "Sirva."], fonte: FONTE_E2E,
  }).select("id, slug").single();
  if (error || !data) throw error ?? new Error("falha ao criar receita");
  // Ingrediente que nenhum teste de busca usa, para não poluir os resultados de /explorar.
  const nomes = op.ingredientes ?? ["gergelim"];
  const { data: ings } = await admin.from("ingredientes").select("id, nome").in("nome", nomes);
  await admin.from("receita_ingredientes").insert(
    nomes.map((n, i) => ({ receita_id: data.id, ingrediente_id: ings!.find((x) => x.nome === n)!.id, ordem: i + 1 })),
  );
  return { id: data.id, slug: data.slug, titulo };
}

export async function bloquear(userId: string) {
  await clienteAdmin().from("profiles").update({ bloqueado: true }).eq("user_id", userId);
}
