import "server-only";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Categoria, Dificuldade, TipoReceita } from "@/lib/receitas/tipos";
import type { Filtros } from "@/lib/receitas/filtros";
import { POR_PAGINA, maxFaltando } from "@/lib/receitas/filtros";
import type { ResumoReceita } from "@/lib/receitas/tipos";
import { urlPublica } from "@/lib/imagens/urls";
import type { Json } from "@/lib/supabase/tipos";

export type IngredienteDaReceita = {
  id: number; nome: string; quantidade: number | null; unidade: string | null;
  observacao: string | null; opcional: boolean;
};

export type ReceitaCompleta = {
  id: number; slug: string; titulo: string; nome_original: string | null; descricao: string | null;
  tipo: TipoReceita; categoria: Categoria; porcoes: number | null;
  tempo_preparo_min: number | null; tempo_cozimento_min: number | null; dificuldade: Dificuldade | null;
  passos: string[]; dicas: string | null; imagem: string | null; status: "pendente" | "aprovada" | "rejeitada";
  fonte: string | null; autor_id: string | null; autor_removido: boolean; imagem_credito: Json | null; revisao_de: number | null;
  campos_incertos: string[]; imagem_original: string | null; imagem_sugerida: string | null; lote_id: number | null; origem: "livro" | "camera" | "usuario";
  motivo_rejeicao: string | null; criado_em: string;
  pais: { codigo: string; nome: string } | null;
  regiao: { nome: string } | null;
  prato: { id: number; nome: string; slug: string } | null;
  ingredientes: IngredienteDaReceita[];
  fotos: { id: number; url: string; legenda: string | null }[];
};

const SELECT_RECEITA = `id, slug, titulo, nome_original, descricao, tipo, categoria, porcoes, tempo_preparo_min, tempo_cozimento_min,
      dificuldade, passos, dicas, imagem, imagem_credito, status, fonte, autor_id, autor_removido, revisao_de, campos_incertos, imagem_original, imagem_sugerida, lote_id, origem,
      motivo_rejeicao, criado_em,
      pais:paises(codigo, nome), regiao:regioes(nome), prato:pratos(id, nome, slug),
      receita_ingredientes(ordem, quantidade, unidade, observacao, opcional, ingrediente:ingredientes(id, nome)),
      fotos_pratos(id, imagem, legenda, status)`;

/** Receita por slug ou id, respeitando a RLS (pendente só para autor/moderação). Null se não existir/visível. */
async function carregarReceita(campo: "slug" | "id", valor: string | number): Promise<ReceitaCompleta | null> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("receitas").select(SELECT_RECEITA).eq(campo, valor).maybeSingle();
  if (!data) return null;
  const ri = [...(data.receita_ingredientes ?? [])].sort((a, b) => a.ordem - b.ordem);
  return {
    ...data,
    pais: data.pais ?? null,
    regiao: data.regiao ?? null,
    prato: data.prato ?? null,
    // Linhas só sugeridas pela IA (sem ingrediente do cadastro) ficam de fora: a moderação as vê à parte.
    ingredientes: ri.flatMap((x) => (x.ingrediente ? [x] : [])).map((x) => ({
      id: x.ingrediente!.id, nome: x.ingrediente!.nome, quantidade: x.quantidade, unidade: x.unidade,
      observacao: x.observacao, opcional: x.opcional,
    })),
    fotos: (data.fotos_pratos ?? [])
      .filter((f) => f.status === "aprovada" && urlPublica(f.imagem))
      .map(({ id, imagem, legenda }) => ({ id, url: urlPublica(imagem)!, legenda })),
  } as ReceitaCompleta;
}

export const receitaPorSlug = cache(async (slug: string): Promise<ReceitaCompleta | null> =>
  /^[a-z0-9-]{1,120}$/.test(slug) ? carregarReceita("slug", slug) : null);

export const receitaPorId = cache(async (id: number): Promise<ReceitaCompleta | null> =>
  Number.isInteger(id) && id > 0 ? carregarReceita("id", id) : null);


/** Executa buscar_receitas com os filtros já validados. */
export async function buscar(f: Filtros): Promise<{ itens: ResumoReceita[]; total: number }> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("buscar_receitas", {
    ing: f.ing,
    max_faltando: maxFaltando(f) ?? undefined,
    contar_basicos: f.basicos,
    termo: f.termo || undefined,
    tipo_f: f.tipo ?? undefined,
    categoria_f: f.categoria ?? undefined,
    continente_f: f.continente ?? undefined,
    pais_f: f.pais ?? undefined,
    tempo_max: f.tempo ?? undefined,
    dificuldade_f: f.dificuldade ?? undefined,
    limite: POR_PAGINA,
    deslocamento: (f.pagina - 1) * POR_PAGINA,
  });
  if (error) throw new Error(`buscar_receitas: ${error.message}`);
  const itens = data ?? [];
  return { itens, total: Number(itens[0]?.total_resultados ?? 0) };
}

/** Nomes dos ingredientes escolhidos (para remontar os chips a partir da URL). */
export async function ingredientesPorIds(ids: number[]): Promise<{ id: number; nome: string }[]> {
  if (!ids.length) return [];
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("ingredientes").select("id, nome").in("id", ids);
  const porId = new Map((data ?? []).map((i) => [i.id, i]));
  return ids.map((id) => porId.get(id)).filter((x): x is { id: number; nome: string } => !!x);
}

/** Opções dos filtros: continentes e países que têm receitas aprovadas. */
export const opcoesDeFiltro = cache(async () => {
  const supabase = await criarClienteServidor();
  const [{ data: continentes }, { data: paises }] = await Promise.all([
    supabase.from("continentes").select("id, nome").order("nome"),
    supabase.rpc("paises_com_receitas"),
  ]);
  return {
    continentes: (continentes ?? []).filter((c) => c.nome !== "Antártida"),
    paises: (paises ?? []).map((p) => ({ codigo: p.codigo, nome: p.nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
  };
});

export type VariacaoDoPrato = {
  slug: string; titulo: string; tipo: TipoReceita; categoria: Categoria;
  tempo_total: number; regiao: string | null;
  pais: { codigo: string; nome: string; continente: string } | null;
};
export type PratoCompleto = { id: number; nome: string; slug: string; descricao: string | null; variacoes: VariacaoDoPrato[] };

/** Prato aprovado + variações aprovadas (com país e continente). */
export const pratoPorSlug = cache(async (slug: string): Promise<PratoCompleto | null> => {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("pratos")
    .select(`id, nome, slug, descricao, status,
      receitas(slug, titulo, tipo, categoria, tempo_preparo_min, tempo_cozimento_min, status, revisao_de,
        regiao:regioes(nome), pais:paises(codigo, nome, continente:continentes(nome)))`)
    .eq("slug", slug)
    .eq("status", "aprovada")
    .maybeSingle();
  if (!data) return null;
  const variacoes = (data.receitas ?? [])
    .filter((r) => r.status === "aprovada" && r.revisao_de === null)
    .map((r) => ({
      slug: r.slug, titulo: r.titulo, tipo: r.tipo, categoria: r.categoria,
      tempo_total: (r.tempo_preparo_min ?? 0) + (r.tempo_cozimento_min ?? 0),
      regiao: r.regiao?.nome ?? null,
      pais: r.pais ? { codigo: r.pais.codigo, nome: r.pais.nome, continente: r.pais.continente?.nome ?? "" } : null,
    }))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, "pt"));
  return { id: data.id, nome: data.nome, slug: data.slug, descricao: data.descricao, variacoes };
});

export type ResumoPrato = { id: number; nome: string; slug: string; variacoes: number; paises: string[]; categoria: Categoria | null };

/** Pratos aprovados com a contagem de variações aprovadas, do que tem mais variações para o que tem menos. */
export const listarPratos = cache(async (): Promise<ResumoPrato[]> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("pratos")
    .select("id, nome, slug, receitas(status, revisao_de, categoria, pais:paises(nome))")
    .eq("status", "aprovada");
  return (data ?? [])
    .map((p) => {
      const ok = (p.receitas ?? []).filter((r) => r.status === "aprovada" && r.revisao_de === null);
      const paises = [...new Set(ok.map((r) => r.pais?.nome).filter((x): x is string => !!x))];
      return { id: p.id, nome: p.nome, slug: p.slug, variacoes: ok.length, paises, categoria: ok[0]?.categoria ?? null };
    })
    .filter((p) => p.variacoes > 0)
    .sort((a, b) => b.variacoes - a.variacoes || a.nome.localeCompare(b.nome, "pt"));
});

/** Números da faixa da página inicial (só conteúdo aprovado). */
export const numerosDoAcervo = cache(async () => {
  const supabase = await criarClienteServidor();
  const [r, paises, pratos, fotos] = await Promise.all([
    supabase.from("receitas").select("id", { count: "exact", head: true }).eq("status", "aprovada"),
    opcoesDeFiltro(),
    listarPratos(),
    supabase.from("fotos_pratos").select("id", { count: "exact", head: true }).eq("status", "aprovada"),
  ]);
  return {
    receitas: r.count ?? 0,
    paises: paises.paises.length,
    pratos: pratos.length,
    fotos: fotos.count ?? 0,
  };
});

/** Receitas aprovadas mais recentes, no formato dos cartões. */
export const receitasRecentes = cache(async (limite = 8): Promise<ResumoReceita[]> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("receitas")
    .select("id, slug, titulo, tipo, categoria, tempo_preparo_min, tempo_cozimento_min, dificuldade, imagem, pais:paises(codigo, nome), prato:pratos(nome)")
    .eq("status", "aprovada").is("revisao_de", null)
    .order("criado_em", { ascending: false }).order("id", { ascending: false })
    .limit(limite);
  return (data ?? []).map((r) => ({
    id: r.id, slug: r.slug, titulo: r.titulo, tipo: r.tipo, categoria: r.categoria,
    pais_codigo: r.pais?.codigo ?? "", pais_nome: r.pais?.nome ?? "",
    tempo_total: (r.tempo_preparo_min ?? 0) + (r.tempo_cozimento_min ?? 0),
    dificuldade: r.dificuldade as ResumoReceita["dificuldade"], imagem: r.imagem as string, prato_nome: r.prato?.nome ?? "",
    total: 0, tenho: 0, faltando: [], porcentagem: 0, total_resultados: 0,
  }));
});

/** Id do usuário logado (ou null). */
export const usuarioAtualId = cache(async (): Promise<string | null> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
});

/** Há uma edição pendente desta receita visível ao usuário atual (o autor ou a moderação)? */
export async function edicaoPendente(receitaId: number): Promise<boolean> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("receitas").select("id").eq("revisao_de", receitaId).eq("status", "pendente").limit(1);
  return (data ?? []).length > 0;
}

/** Pratos aprovados (id e nome) para os selects dos formulários. */
export const pratosParaSelect = cache(async (): Promise<{ id: number; nome: string }[]> => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("pratos").select("id, nome").eq("status", "aprovada").order("nome");
  return data ?? [];
});

/** Fotos pendentes do próprio usuário nesta receita, com URL assinada (10 min) do bucket privado. */
export async function minhasFotosPendentes(receitaId: number, uid: string): Promise<{ id: number; url: string; legenda: string | null }[]> {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("fotos_pratos").select("id, imagem, legenda")
    .eq("receita_id", receitaId).eq("usuario_id", uid).eq("status", "pendente").order("id");
  const fotos = (data ?? []).filter((f) => f.imagem.startsWith("envios/"));
  if (!fotos.length) return [];
  const { data: assinadas } = await supabase.storage.from("envios")
    .createSignedUrls(fotos.map((f) => f.imagem.slice("envios/".length)), 600);
  return fotos.flatMap((f, i) => (assinadas?.[i]?.signedUrl ? [{ id: f.id, url: assinadas[i].signedUrl, legenda: f.legenda }] : []));
}

/** Fotos aprovadas mais recentes (início). */
export const fotosRecentes = cache(async (limite = 8) => {
  const supabase = await criarClienteServidor();
  const { data } = await supabase.from("fotos_pratos")
    .select("id, imagem, legenda, receita:receitas(slug, titulo)")
    .eq("status", "aprovada").order("criado_em", { ascending: false }).limit(limite);
  return (data ?? []).flatMap((f) => {
    const url = urlPublica(f.imagem);
    return url && f.receita ? [{ id: f.id, url, legenda: f.legenda, slug: f.receita.slug, titulo: f.receita.titulo }] : [];
  });
});
