import { CATEGORIAS, DIFICULDADES, type Categoria, type Dificuldade } from "@/lib/receitas/tipos";

export type Filtros = {
  ing: number[];
  /** null = padrão (2 quando há ingredientes). */
  faltando: number | null;
  basicos: boolean;
  termo: string;
  tipo: "doce" | "salgado" | null;
  categoria: Categoria | null;
  continente: number | null;
  pais: string | null;
  tempo: number | null;
  dificuldade: Dificuldade | null;
  pagina: number;
};

export const FALTANDO_PADRAO = 2;
/** "Qualquer quantidade" (o máximo aceito na URL). */
export const FALTANDO_TODAS = 10;
export const TEMPOS = [30, 60, 120] as const;
export const POR_PAGINA = 24;
const PAGINAS_NA_TELA = 4; // 4 × 24 = 96: buscar_receitas devolve no máximo 100 por vez

/** "Mais receitas" acrescenta: a página N mostra da 1ª à N-ésima (até 4 páginas na tela; depois a janela anda). */
export function faixaDaPagina(pagina: number): { limite: number; deslocamento: number } {
  const naTela = Math.min(pagina, PAGINAS_NA_TELA);
  return { limite: naTela * POR_PAGINA, deslocamento: (pagina - naTela) * POR_PAGINA };
}

type Params = Record<string, string | string[] | undefined>;

const um = (v: string | string[] | undefined): string => (Array.isArray(v) ? v[0] ?? "" : v ?? "").trim();
const inteiro = (v: string): number | null => (/^\d{1,6}$/.test(v) ? Number(v) : null);

/** Lê e valida os filtros da URL. Valores inválidos viram o padrão (nunca lança). */
export function lerFiltros(sp: Params): Filtros {
  const brutoIng = Array.isArray(sp.ing) ? sp.ing.join(",") : sp.ing ?? "";
  const ing = [...new Set(brutoIng.split(",").map((s) => inteiro(s.trim())).filter((n): n is number => n !== null && n > 0))].slice(0, 20);
  const falt = inteiro(um(sp.faltando));
  const tipo = um(sp.tipo);
  const cat = um(sp.categoria);
  const dif = um(sp.dificuldade);
  const pais = um(sp.pais);
  const tempo = inteiro(um(sp.tempo));
  const cont = inteiro(um(sp.continente));
  const pagina = inteiro(um(sp.pagina));
  return {
    ing,
    faltando: falt !== null && falt <= 10 ? falt : null,
    basicos: um(sp.basicos) === "1",
    termo: um(sp.termo).slice(0, 80),
    tipo: tipo === "doce" || tipo === "salgado" ? tipo : null,
    categoria: (CATEGORIAS as readonly string[]).includes(cat) ? (cat as Categoria) : null,
    continente: cont !== null && cont >= 1 && cont <= 7 ? cont : null,
    pais: /^[A-Z]{2}$/.test(pais) ? pais : null,
    tempo: tempo !== null && (TEMPOS as readonly number[]).includes(tempo) ? tempo : null,
    dificuldade: (DIFICULDADES as readonly string[]).includes(dif) ? (dif as Dificuldade) : null,
    pagina: pagina !== null && pagina >= 1 ? Math.min(pagina, 500) : 1,
  };
}

/**
 * Valor de `max_faltando` para buscar_receitas: sem ingredientes não se aplica (undefined);
 * "Qualquer" (FALTANDO_TODAS) é sem limite (null); senão o escolhido ou o padrão.
 */
export function maxFaltando(f: Filtros): number | null | undefined {
  if (!f.ing.length) return undefined;
  const n = f.faltando ?? FALTANDO_PADRAO;
  return n >= FALTANDO_TODAS ? null : n;
}

/** Escapa %, _ e a barra para o LIKE da busca por nome tratar o texto como literal. */
export function escaparLike(t: string): string {
  return t.replace(/[\\%_]/g, (c) => "\\" + c);
}

/** Monta a query string, omitindo os padrões. */
export function paraQuery(f: Partial<Filtros>): string {
  const q = new URLSearchParams();
  if (f.ing?.length) q.set("ing", f.ing.join(","));
  if (f.faltando != null) q.set("faltando", String(f.faltando));
  if (f.basicos) q.set("basicos", "1");
  if (f.termo) q.set("termo", f.termo);
  if (f.tipo) q.set("tipo", f.tipo);
  if (f.categoria) q.set("categoria", f.categoria);
  if (f.continente) q.set("continente", String(f.continente));
  if (f.pais) q.set("pais", f.pais);
  if (f.tempo) q.set("tempo", String(f.tempo));
  if (f.dificuldade) q.set("dificuldade", f.dificuldade);
  if (f.pagina && f.pagina > 1) q.set("pagina", String(f.pagina));
  return q.toString().replace(/%2C/g, ",");
}
