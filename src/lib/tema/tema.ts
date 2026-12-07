export type Tema = "terracota" | "ervas" | "especiarias";
export type Aparencia = "claro" | "escuro" | "auto";
export type Modo = "claro" | "escuro";

export const TEMAS: readonly Tema[] = ["terracota", "ervas", "especiarias"];
export const APARENCIAS: readonly Aparencia[] = ["claro", "escuro", "auto"];
export const TEMA_PADRAO: Tema = "terracota";
export const APARENCIA_PADRAO: Aparencia = "auto";

/** Nome usado no localStorage e no cookie. */
export const CHAVE_TEMA = "lr-tema";
export const CHAVE_APARENCIA = "lr-aparencia";

export function resolverModo(aparencia: Aparencia, sistemaEscuro: boolean): Modo {
  if (aparencia === "auto") return sistemaEscuro ? "escuro" : "claro";
  return aparencia;
}

export function normalizarTema(v: unknown): Tema {
  return TEMAS.includes(v as Tema) ? (v as Tema) : TEMA_PADRAO;
}

export function normalizarAparencia(v: unknown): Aparencia {
  return APARENCIAS.includes(v as Aparencia) ? (v as Aparencia) : APARENCIA_PADRAO;
}

export const INFO_TEMAS: Record<Tema, { nome: string; descricao: string; amostras: [string, string, string] }> = {
  terracota: { nome: "Terracota & Azeite", descricao: "quente, de panela de barro", amostras: ["#B4532F", "#5E6B3A", "#E0A526"] },
  ervas: { nome: "Ervas Frescas", descricao: "verde de horta e tomate", amostras: ["#2F5D4A", "#C8553D", "#D9A13B"] },
  especiarias: { nome: "Açafrão & Páprica", descricao: "especiarias e mercado", amostras: ["#9E2B25", "#C27C12", "#2E6E73"] },
};
