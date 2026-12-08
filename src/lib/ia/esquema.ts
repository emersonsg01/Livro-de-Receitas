import { z } from "zod";

/** Campos que a IA pode marcar como incertos (igual a public.campos_extraiveis() no banco). */
export const CAMPOS_EXTRAIVEIS = [
  "titulo", "nome_original", "pais", "tipo", "categoria", "porcoes", "tempo_preparo_min",
  "tempo_cozimento_min", "dificuldade", "ingredientes", "passos", "dicas",
] as const;

export const CATEGORIAS_RECEITA = [
  "entrada", "prato_principal", "acompanhamento", "sobremesa", "bebida", "pao", "molho", "lanche", "sopa",
] as const;

// Sem min/max: a saída estruturada não garante restrições numéricas; normalizarExtracao confere depois.
const IngredienteSchema = z.object({
  texto_original: z.string(),
  nome: z.string(),
  quantidade: z.number().nullable(),
  unidade: z.string().nullable(),
  observacao: z.string().nullable(),
  opcional: z.boolean(),
});

const CaixaSchema = z.object({ x: z.number(), y: z.number(), largura: z.number(), altura: z.number() });

const ReceitaSchema = z.object({
  titulo: z.string(),
  nome_original: z.string().nullable(),
  pais_codigo: z.string().nullable(),
  tipo: z.enum(["doce", "salgado"]),
  categoria: z.enum(CATEGORIAS_RECEITA),
  porcoes: z.number().nullable(),
  tempo_preparo_min: z.number().nullable(),
  tempo_cozimento_min: z.number().nullable(),
  dificuldade: z.enum(["facil", "media", "dificil"]).nullable(),
  ingredientes: z.array(IngredienteSchema),
  passos: z.array(z.string()),
  dicas: z.string().nullable(),
  campos_incertos: z.array(z.string()),
  prato_sugerido: z.string().nullable(),
  foto: CaixaSchema.nullable(),
  continua_na_proxima_pagina: z.boolean(),
});

export const ExtracaoSchema = z.object({ receitas: z.array(ReceitaSchema) });

export type ExtracaoBruta = z.infer<typeof ExtracaoSchema>;
export type ReceitaBruta = z.infer<typeof ReceitaSchema>;
export type Caixa = z.infer<typeof CaixaSchema>;
/** Depois de normalizada, a forma é a mesma; os valores já foram conferidos. */
export type ReceitaExtraida = ReceitaBruta;
export type Extracao = ExtracaoBruta;

const LIMITE_NUMERO = 10_000;

/** Inteiro dentro dos limites do banco (porções > 0; tempos >= 0), ou null + incerto. */
function inteiroValido(v: number | null, minimo: number): { valor: number | null; incerto: boolean } {
  if (v === null) return { valor: null, incerto: false };
  const n = Number.isFinite(v) ? Math.round(v) : NaN;
  if (!(n >= minimo && n <= LIMITE_NUMERO)) return { valor: null, incerto: true };
  return { valor: n, incerto: false };
}

function caixaValida(c: Caixa | null): Caixa | null {
  if (!c) return null;
  const { x, y, largura, altura } = c;
  const dentro = [x, y, largura, altura].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)
    && x + largura <= 1.0001 && y + altura <= 1.0001;
  return dentro && largura * altura >= 0.01 ? c : null;
}

function normalizarReceita(r: ReceitaBruta, paises: Set<string>): ReceitaExtraida | null {
  const titulo = r.titulo.trim();
  const passos = r.passos.map((p) => p.trim()).filter(Boolean);
  const incertos = new Set<string>(r.campos_incertos.filter((c) => (CAMPOS_EXTRAIVEIS as readonly string[]).includes(c)));
  const ingredientes = r.ingredientes
    .filter((i) => i.nome.trim())
    .map((i) => {
      const q = i.quantidade !== null && (!Number.isFinite(i.quantidade) || i.quantidade < 0 || i.quantidade > LIMITE_NUMERO);
      if (q) incertos.add("ingredientes");
      return {
        ...i, nome: i.nome.trim(), texto_original: i.texto_original.trim(), quantidade: q ? null : i.quantidade,
        unidade: i.unidade?.trim() || null, observacao: i.observacao?.trim() || null,
      };
    });
  if (!titulo || (!passos.length && !ingredientes.length)) return null;

  let pais = r.pais_codigo?.trim().toUpperCase() || null;
  if (pais && !paises.has(pais)) { pais = null; incertos.add("pais"); }
  const numeros = {} as Record<"porcoes" | "tempo_preparo_min" | "tempo_cozimento_min", number | null>;
  for (const campo of ["porcoes", "tempo_preparo_min", "tempo_cozimento_min"] as const) {
    const { valor, incerto } = inteiroValido(r[campo], campo === "porcoes" ? 1 : 0);
    numeros[campo] = valor;
    if (incerto) incertos.add(campo);
  }
  return {
    ...r, ...numeros, titulo, passos, ingredientes, pais_codigo: pais,
    nome_original: r.nome_original?.trim() || null, dicas: r.dicas?.trim() || null,
    prato_sugerido: r.prato_sugerido?.trim() || null, foto: caixaValida(r.foto),
    campos_incertos: [...incertos].sort(),
  };
}

/** Confere o que a IA devolveu: descarta o inválido e marca como incerto o que não dá para confiar. */
export function normalizarExtracao(bruta: ExtracaoBruta, paises: Set<string>): Extracao {
  return { receitas: bruta.receitas.flatMap((r) => normalizarReceita(r, paises) ?? []) };
}
