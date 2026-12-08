import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Status = "pendente" | "aprovada" | "rejeitada";
export type EnvioReceita = { id: number; titulo: string; slug: string; status: Status; motivo: string | null; edicaoDe: string | null; criadoEm: string };
export type EnvioFoto = { id: number; legenda: string | null; status: Status; motivo: string | null; receita: string; slug: string; criadoEm: string };

/** Receitas e fotos enviadas pelo usuário (a RLS já restringe ao que ele pode ver). */
export async function meusEnvios(uid: string): Promise<{ receitas: EnvioReceita[]; fotos: EnvioFoto[] }> {
  const supabase = await criarClienteServidor();
  const [{ data: rs }, { data: fs }] = await Promise.all([
    supabase.from("receitas").select("id, titulo, slug, status, motivo_rejeicao, revisao_de, criado_em")
      .eq("autor_id", uid).order("criado_em", { ascending: false }).limit(100),
    supabase.from("fotos_pratos").select("id, legenda, status, motivo_rejeicao, criado_em, receita:receitas(titulo, slug)")
      .eq("usuario_id", uid).order("criado_em", { ascending: false }).limit(100),
  ]);
  const idsOriginais = [...new Set((rs ?? []).flatMap((r) => (r.revisao_de ? [r.revisao_de] : [])))];
  const { data: originais } = idsOriginais.length
    ? await supabase.from("receitas").select("id, titulo").in("id", idsOriginais)
    : { data: [] as { id: number; titulo: string }[] };
  const tituloDe = new Map((originais ?? []).map((o) => [o.id, o.titulo]));
  return {
    receitas: (rs ?? []).map((r) => ({
      id: r.id, titulo: r.titulo, slug: r.slug, status: r.status, motivo: r.motivo_rejeicao,
      edicaoDe: r.revisao_de ? tituloDe.get(r.revisao_de) ?? r.titulo : null, criadoEm: r.criado_em,
    })),
    fotos: (fs ?? []).map((f) => ({
      id: f.id, legenda: f.legenda, status: f.status, motivo: f.motivo_rejeicao,
      receita: f.receita?.titulo ?? "", slug: f.receita?.slug ?? "", criadoEm: f.criado_em,
    })),
  };
}

export type ItemFila = {
  id: number; titulo: string; origem: string; incertos: number; edicao: boolean; lote: number | null; criadoEm: string; autor: string;
};

/** Contagens do resumo do painel. */
export async function resumoModeracao() {
  const supabase = await criarClienteServidor();
  const contar = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);
  const base = () => supabase.from("receitas").select("id", { count: "exact", head: true }).eq("status", "pendente");
  const [novas, edicoes, incertas, fotos] = await Promise.all([
    contar(base().is("revisao_de", null)),
    contar(base().not("revisao_de", "is", null)),
    contar(base().neq("campos_incertos", [])),
    contar(supabase.from("fotos_pratos").select("id", { count: "exact", head: true }).eq("status", "pendente")),
  ]);
  return { novas, edicoes, incertas, fotos };
}

async function nomesDeAutores(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("profiles").select("user_id, nome, sobrenome").in("user_id", ids);
  return new Map((data ?? []).map((p) => [p.user_id, [p.nome, p.sobrenome].filter(Boolean).join(" ") || "Sem nome"]));
}

/** Fila de receitas pendentes. Ordem "incertezas" = menos campos incertos primeiro. */
export async function filaReceitas(op: { lote: number | null; ordem: "incertezas" | "recentes" }): Promise<{ itens: ItemFila[]; semIncertos: number }> {
  const supabase = await criarClienteServidor();
  let q = supabase.from("receitas").select("id, titulo, origem, campos_incertos, revisao_de, lote_id, criado_em, autor_id")
    .eq("status", "pendente").order("criado_em", { ascending: op.ordem === "incertezas" }).limit(200);
  if (op.lote != null) q = q.eq("lote_id", op.lote);
  const [{ data }, { data: semIncertos }] = await Promise.all([q, supabase.rpc("contar_lote", { lote: op.lote ?? undefined })]);
  const autores = await nomesDeAutores([...new Set((data ?? []).flatMap((r) => (r.autor_id ? [r.autor_id] : [])))]);
  const itens = (data ?? []).map((r) => ({
    id: r.id, titulo: r.titulo, origem: r.origem, incertos: r.campos_incertos.length, edicao: r.revisao_de != null,
    lote: r.lote_id, criadoEm: r.criado_em, autor: r.autor_id ? autores.get(r.autor_id) ?? "—" : "Importação",
  }));
  if (op.ordem === "incertezas") itens.sort((a, b) => a.incertos - b.incertos);
  return { itens, semIncertos: semIncertos ?? 0 };
}

export async function nomeDoAutor(id: string | null): Promise<string> {
  if (!id) return "Importação";
  return (await nomesDeAutores([id])).get(id) ?? "—";
}

/** URL assinada (10 min) do scan original no bucket privado "scans" (Fase 4). */
export async function urlDoScan(caminho: string | null): Promise<string | null> {
  if (!caminho) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.storage.from("scans").createSignedUrl(caminho.replace(/^scans\//, ""), 600);
  return data?.signedUrl ?? null;
}
