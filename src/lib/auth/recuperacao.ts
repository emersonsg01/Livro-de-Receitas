/** Janela em que quem abriu o link de recuperação pode criar senha nova sem a atual. */
export const JANELA_RECUPERACAO_SEG = 15 * 60;

type EntradaAmr = { method?: unknown; timestamp?: unknown };

/**
 * A própria sessão diz como o usuário se autenticou (claim `amr` do JWT, assinada pelo
 * Supabase). Só uma autenticação recente por link de e-mail ("otp"/"recovery") libera a troca sem a senha atual
 * — quem abriu o link controla a caixa de entrada, o mesmo que pedir recuperação.
 */
export function ehSessaoDeRecuperacao(amr: unknown, agoraSeg: number = Math.floor(Date.now() / 1000)): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some((e: EntradaAmr) =>
    typeof e === "object" && e !== null && (e.method === "recovery" || e.method === "otp") &&
    typeof e.timestamp === "number" && agoraSeg - e.timestamp <= JANELA_RECUPERACAO_SEG);
}
