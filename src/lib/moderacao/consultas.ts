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

export async function nomeDoAutor(id: string | null, autorRemovido = false): Promise<string> {
  if (autorRemovido) return "autor removido";
  if (!id) return "Importação";
  return (await nomesDeAutores([id])).get(id) ?? "—";
}

/**
 * URL assinada (10 min) de um arquivo privado guardado como "<bucket>/<chave>": "scans/…" (páginas dos
 * livros e recortes do importador) ou "envios/…" (fotos de página da câmera). Outros buckets: null.
 */
export async function urlPrivada(caminho: string | null): Promise<string | null> {
  const m = caminho?.match(/^(scans|envios)\/(.+)$/);
  if (!m || m[2].includes("..")) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase.storage.from(m[1]).createSignedUrl(m[2], 600);
  return data?.signedUrl ?? null;
}

export type LoteImportacao = {
  id: number; livro: string; criadoEm: string; paginas: number; concluidas: number; comErro: number;
  receitas: number; custoUsd: number; erros: { arquivo: string; pagina: number; erro: string }[];
};

/** Lotes do importador (mais recentes primeiro), com a soma das páginas e os erros de cada um. */
export async function lotesImportacao(limite = 50): Promise<LoteImportacao[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("lotes")
    .select("id, livro, criado_em, importacoes(id, arquivo, pagina, hash, status, receitas_geradas, custo_usd, erro)")
    .order("criado_em", { ascending: false }).limit(limite);
  // Tentativa interrompida (processando) que já tem tentativa mais nova da mesma página não conta mais.
  const ultimaPorHash = new Map<string, number>();
  for (const i of (data ?? []).flatMap((l) => l.importacoes ?? [])) ultimaPorHash.set(i.hash, Math.max(i.id, ultimaPorHash.get(i.hash) ?? 0));
  return (data ?? []).map((l) => {
    const imps = (l.importacoes ?? []).filter((i) => i.status !== "processando" || ultimaPorHash.get(i.hash) === i.id);
    return {
      id: l.id, livro: l.livro, criadoEm: l.criado_em, paginas: imps.length,
      concluidas: imps.filter((i) => i.status === "concluida").length,
      comErro: imps.filter((i) => i.status === "erro").length,
      receitas: imps.reduce((n, i) => n + i.receitas_geradas, 0),
      custoUsd: imps.reduce((n, i) => n + Number(i.custo_usd), 0),
      erros: imps.filter((i) => i.status === "erro")
        .map((i) => ({ arquivo: i.arquivo, pagina: i.pagina, erro: i.erro ?? "Erro desconhecido." })),
    };
  });
}

/** Livros que já passaram pelo importador ou que estão marcados como "não importar". */
export async function livrosImportacao(): Promise<{ livro: string; bloqueado: boolean }[]> {
  const supabase = await criarClienteServidor();
  const [{ data: lotes }, { data: bloqueados }] = await Promise.all([
    supabase.from("lotes").select("livro").limit(1000),
    supabase.from("livros_bloqueados").select("livro"),
  ]);
  const travados = new Set((bloqueados ?? []).map((b) => b.livro));
  const nomes = new Set([...(lotes ?? []).map((l) => l.livro), ...travados]);
  return [...nomes].sort((a, b) => a.localeCompare(b, "pt-BR")).map((livro) => ({ livro, bloqueado: travados.has(livro) }));
}

/** Páginas com erro em todos os lotes (para o cartão do resumo). */
export async function contarErrosImportacao(): Promise<number> {
  const supabase = await criarClienteServidor();
  const { count } = await supabase.from("importacoes").select("id", { count: "exact", head: true }).eq("status", "erro");
  return count ?? 0;
}

export type Sugestao = { linha: number; nome: string; quantidade: number | null; unidade: string | null };

/** Ingredientes que a IA leu e que não existem no cadastro (precisam ser resolvidos antes de aprovar). */
export async function sugestoesDaReceita(id: number): Promise<Sugestao[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("receita_ingredientes").select("id, nome_sugerido, quantidade, unidade, ordem")
    .eq("receita_id", id).not("nome_sugerido", "is", null).order("ordem");
  return (data ?? []).map((l) => ({ linha: l.id, nome: l.nome_sugerido!, quantidade: l.quantidade, unidade: l.unidade }));
}

/** Ingredientes do cadastro para o seletor "Ligar a existente". */
export async function ingredientesCanonicos(): Promise<{ id: number; nome: string }[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("ingredientes").select("id, nome").order("nome").limit(5000);
  return data ?? [];
}
