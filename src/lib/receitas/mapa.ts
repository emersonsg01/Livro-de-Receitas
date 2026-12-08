export type Coordenada = { lat: number; lng: number };
export type Pino = { slug: string; titulo: string; paisCodigo: string; bandeira: string; x: number; y: number };

const limitar = (n: number) => Math.min(100, Math.max(0, n));
const arred = (n: number) => Math.round(n * 100) / 100;

/** Projeção equirretangular em porcentagem do mapa (x: longitude, y: latitude). */
export function projetar(lat: number, lng: number): { x: number; y: number } {
  return { x: arred(limitar((lng + 180) / 3.6)), y: arred(limitar((90 - lat) / 1.8)) };
}

/** Emoji da bandeira a partir do código ISO de 2 letras. */
export function bandeira(codigo: string): string {
  if (!/^[A-Z]{2}$/.test(codigo)) return "";
  return String.fromCodePoint(...[...codigo].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/**
 * Um pino por variação com país conhecido. Pinos que cairiam um sobre o outro (mesmo país
 * ou países vizinhos) descem 5% do mapa — a altura de um pino — até ficarem livres.
 */
export function pinosDoPrato(
  variacoes: { slug: string; titulo: string; paisCodigo: string | null }[],
  coords: (codigo: string) => Coordenada | null,
): Pino[] {
  const pinos: Pino[] = [];
  for (const v of variacoes) {
    if (!v.paisCodigo) continue;
    const c = coords(v.paisCodigo);
    if (!c || !Number.isFinite(c.lat) || !Number.isFinite(c.lng)) continue;
    const { x } = projetar(c.lat, c.lng);
    let { y } = projetar(c.lat, c.lng);
    for (let i = 0; i < 20 && pinos.some((p) => Math.abs(p.x - x) < 4 && Math.abs(p.y - y) < 5); i++) y = arred(limitar(y + 5));
    pinos.push({ slug: v.slug, titulo: v.titulo, paisCodigo: v.paisCodigo, bandeira: bandeira(v.paisCodigo), x, y });
  }
  return pinos;
}
