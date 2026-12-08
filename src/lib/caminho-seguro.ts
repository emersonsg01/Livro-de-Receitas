/** Só aceita caminhos internos (evita redirecionamento aberto). */
export function caminhoSeguro(volta: unknown, padrao = "/"): string {
  return typeof volta === "string" && volta.startsWith("/") && !volta.startsWith("//") && !volta.startsWith("/\\") ? volta : padrao;
}
