import "server-only";
import { cache } from "react";
import { criarClienteServidor } from "@/lib/supabase/server";
import type { Categoria, Dificuldade, TipoReceita } from "@/lib/receitas/tipos";

export type IngredienteDaReceita = {
  id: number; nome: string; quantidade: number | null; unidade: string | null;
  observacao: string | null; opcional: boolean;
};

export type ReceitaCompleta = {
  id: number; slug: string; titulo: string; nome_original: string | null; descricao: string | null;
  tipo: TipoReceita; categoria: Categoria; porcoes: number | null;
  tempo_preparo_min: number | null; tempo_cozimento_min: number | null; dificuldade: Dificuldade | null;
  passos: string[]; dicas: string | null; imagem: string | null; status: "pendente" | "aprovada" | "rejeitada";
  fonte: string | null;
  pais: { codigo: string; nome: string } | null;
  regiao: { nome: string } | null;
  prato: { nome: string; slug: string } | null;
  ingredientes: IngredienteDaReceita[];
  fotos: { id: number; imagem: string; legenda: string | null }[];
};

/** Receita pelo slug, respeitando a RLS (pendente só para autor/moderação). Null se não existir/visível. */
export const receitaPorSlug = cache(async (slug: string): Promise<ReceitaCompleta | null> => {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("receitas")
    .select(`id, slug, titulo, nome_original, descricao, tipo, categoria, porcoes, tempo_preparo_min, tempo_cozimento_min,
      dificuldade, passos, dicas, imagem, status, fonte,
      pais:paises(codigo, nome), regiao:regioes(nome), prato:pratos(nome, slug),
      receita_ingredientes(ordem, quantidade, unidade, observacao, opcional, ingrediente:ingredientes(id, nome)),
      fotos_pratos(id, imagem, legenda, status)`)
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  const ri = [...(data.receita_ingredientes ?? [])].sort((a, b) => a.ordem - b.ordem);
  return {
    ...data,
    pais: data.pais ?? null,
    regiao: data.regiao ?? null,
    prato: data.prato ?? null,
    ingredientes: ri.map((x) => ({
      id: x.ingrediente!.id, nome: x.ingrediente!.nome, quantidade: x.quantidade, unidade: x.unidade,
      observacao: x.observacao, opcional: x.opcional,
    })),
    fotos: (data.fotos_pratos ?? []).filter((f) => f.status === "aprovada").map(({ id, imagem, legenda }) => ({ id, imagem, legenda })),
  } as ReceitaCompleta;
});
