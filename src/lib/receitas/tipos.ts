import type { Database } from "@/lib/supabase/tipos";

type Enums = Database["public"]["Enums"];
export type Categoria = Enums["categoria_receita"];
export type Dificuldade = Enums["dificuldade_receita"];
export type TipoReceita = Enums["tipo_receita"];

export const CATEGORIAS: readonly Categoria[] = ["entrada", "prato_principal", "acompanhamento", "sobremesa", "bebida", "pao", "molho", "lanche", "sopa"];
export const DIFICULDADES: readonly Dificuldade[] = ["facil", "media", "dificil"];

export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  entrada: "Entrada", prato_principal: "Prato principal", acompanhamento: "Acompanhamento", sobremesa: "Sobremesa",
  bebida: "Bebida", pao: "Pão", molho: "Molho", lanche: "Lanche", sopa: "Sopa",
};
export const EMOJI_CATEGORIA: Record<Categoria, string> = {
  entrada: "🥗", prato_principal: "🍲", acompanhamento: "🥔", sobremesa: "🍮",
  bebida: "🍹", pao: "🥖", molho: "🥫", lanche: "🥪", sopa: "🥣",
};
export const ROTULO_DIFICULDADE: Record<Dificuldade, string> = { facil: "Fácil", media: "Média", dificil: "Difícil" };
export const ROTULO_TIPO: Record<TipoReceita, string> = { doce: "Doce", salgado: "Salgado" };
export const EMOJI_CONTINENTE: Record<string, string> = {
  "África": "🌍", "Europa": "🌍", "América do Norte": "🌎", "América do Sul": "🌎", "Ásia": "🌏", "Oceania": "🌏", "Antártida": "🧊",
};

/** "1h10", "45 min" ou "—". */
export function formatarTempo(min: number | null | undefined): string {
  if (min == null || min <= 0) return "—";
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/** Classe de fundo estável para uma receita sem foto. */
export function fundoDe(chave: string | number): string {
  const s = String(chave);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return `f${(h % 6) + 1}`;
}

/** Uma linha de buscar_receitas. */
export type ResumoReceita = Database["public"]["Functions"]["buscar_receitas"]["Returns"][number];
