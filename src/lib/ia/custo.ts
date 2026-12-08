import type { NomeProvedor, Uso } from "./tipos";

/** Preço do Claude Opus 5.5 em US$ por milhão de tokens (para estimativas). */
export const PRECO = { entrada: 4, saida: 20 } as const;

/** Tokens de saída e de prompt usados na estimativa do `--simular`. */
export const ESTIMATIVA_SAIDA_POR_PAGINA = 2500;
export const ESTIMATIVA_PROMPT = 1800;

export function custoUsd(uso: Uso, provedor: NomeProvedor): number {
  if (provedor !== "anthropic") return 0;
  return (uso.entrada * PRECO.entrada + uso.saida * PRECO.saida) / 1_000_000;
}

/** Tokens de uma imagem: reduzida a 1568 px no maior lado, ≈ l×a/750, até 1600 por imagem. */
export function estimarTokensImagem(largura: number, altura: number): number {
  const f = Math.min(1, 1568 / Math.max(largura, altura));
  return Math.min(1600, Math.ceil((Math.round(largura * f) * Math.round(altura * f)) / 750));
}
