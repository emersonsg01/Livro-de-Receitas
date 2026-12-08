const BASE = "http://interno.invalid";

/**
 * Só aceita caminhos internos (evita redirecionamento aberto).
 * Recusa caracteres de controle e barras invertidas (literais ou codificadas), que o
 * parser de URL do navegador normaliza para "//host", e confere a origem após resolver.
 */
export function caminhoSeguro(volta: unknown, padrao = "/"): string {
  if (typeof volta !== "string" || !volta.startsWith("/") || volta.startsWith("//")) return padrao;
  if (/[\x00-\x1f\x7f\\]|%5c|%2f%2f/i.test(volta)) return padrao;
  try {
    const u = new URL(volta, BASE);
    if (u.origin !== BASE) return padrao;
    return u.pathname + u.search + u.hash;
  } catch {
    return padrao;
  }
}
