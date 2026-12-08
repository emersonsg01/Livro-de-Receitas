import { createHmac, timingSafeEqual } from "node:crypto";

const B64URL = /^[A-Za-z0-9_-]+$/;

/**
 * Valida o `signed_request` do callback de exclusão de dados da Meta:
 * "<assinatura>.<payload>", ambos base64url; assinatura = HMAC-SHA256(payload, segredo do app).
 * Devolve o user_id (app-scoped) ou null se algo não confere.
 */
export function lerSignedRequest(sr: string, segredo: string): { user_id: string } | null {
  if (!segredo) return null;
  const partes = sr.split(".");
  if (partes.length !== 2) return null;
  const [sig, corpo] = partes;
  if (!B64URL.test(sig) || !B64URL.test(corpo)) return null;

  const esperada = createHmac("sha256", segredo).update(corpo).digest();
  const recebida = Buffer.from(sig, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;

  try {
    const dados = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8")) as { algorithm?: unknown; user_id?: unknown };
    if (typeof dados.algorithm !== "string" || dados.algorithm.toUpperCase() !== "HMAC-SHA256") return null;
    if ((typeof dados.user_id !== "string" && typeof dados.user_id !== "number") || !/^\d{1,40}$/.test(String(dados.user_id))) return null;
    return { user_id: String(dados.user_id) };
  } catch {
    return null;
  }
}
