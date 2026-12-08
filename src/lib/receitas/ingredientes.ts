import type { Database } from "@/lib/supabase/tipos";

export type CategoriaIngrediente = Database["public"]["Enums"]["categoria_ingrediente"];
export const CATEGORIAS_INGREDIENTE: readonly CategoriaIngrediente[] =
  ["hortifruti", "carnes", "peixes", "laticinios", "graos", "temperos", "padaria", "bebidas", "outros"];
export const ROTULO_CATEGORIA_INGREDIENTE: Record<CategoriaIngrediente, string> = {
  hortifruti: "Hortifrúti", carnes: "Carnes", peixes: "Peixes", laticinios: "Laticínios", graos: "Grãos",
  temperos: "Temperos", padaria: "Padaria", bebidas: "Bebidas", outros: "Outros",
};
