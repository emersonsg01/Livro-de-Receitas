// Fotos do Wikimedia Commons: só licenças que permitem uso com crédito (sem NC/ND).

export type CreditoImagem = { autor: string; licenca: string; licenca_url: string | null; fonte_url: string };
type Metadados = Record<string, { value?: string } | undefined>;

export function licencaLivre(nome: string): boolean {
  const n = nome.trim().toLowerCase();
  if (!n || /\b(nc|nd)\b|non-?commercial|no-?deriv/.test(n.replace(/-/g, " "))) return false;
  return n === "cc0" || n.startsWith("public domain") || /^cc[ -]by([ -]sa)?[ -]\d/.test(n);
}

const semHtml = (s = "") =>
  s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, " ").trim();

/** Crédito a partir do extmetadata da API do Commons; null se a licença não for livre. */
export function creditoDoCommons(arquivo: string, meta: Metadados): CreditoImagem | null {
  const licenca = semHtml(meta.LicenseShortName?.value);
  if (!licencaLivre(licenca)) return null;
  const url = meta.LicenseUrl?.value?.trim() ?? "";
  return {
    autor: semHtml(meta.Artist?.value).slice(0, 200) || "Autor desconhecido",
    licenca,
    licenca_url: /^https?:\/\//.test(url) ? url : null,
    fonte_url: `https://commons.wikimedia.org/wiki/${encodeURI(arquivo.replace(/ /g, "_")).replace(/\?/g, "%3F")}`,
  };
}

/** Lê o crédito guardado em receitas.imagem_credito (jsonb), descartando o que não tiver o formato certo. */
export function lerCredito(v: unknown): CreditoImagem | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const http = (x: unknown) => (typeof x === "string" && /^https?:\/\//.test(x) ? x : null);
  if (typeof o.autor !== "string" || typeof o.licenca !== "string" || !http(o.fonte_url)) return null;
  return { autor: o.autor, licenca: o.licenca, licenca_url: http(o.licenca_url), fonte_url: http(o.fonte_url)! };
}
