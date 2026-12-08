import sharp from "sharp";
import type { Caixa } from "./esquema";

export type Retangulo = { left: number; top: number; width: number; height: number };

/** Caixa em frações (0–1) → retângulo em pixels, sempre dentro da imagem e com pelo menos 1 px. */
export function retanguloEmPixels(caixa: Caixa, largura: number, altura: number): Retangulo {
  const left = Math.min(largura - 1, Math.max(0, Math.round(caixa.x * largura)));
  const top = Math.min(altura - 1, Math.max(0, Math.round(caixa.y * altura)));
  const width = Math.max(1, Math.min(Math.round(caixa.largura * largura), largura - left));
  const height = Math.max(1, Math.min(Math.round(caixa.altura * altura), altura - top));
  return { left, top, width, height };
}

/** Recorta a foto do prato indicada pela IA (JPEG, qualidade 0,85). */
export async function recortarFoto(jpeg: Buffer, caixa: Caixa): Promise<Buffer> {
  const meta = await sharp(jpeg).metadata();
  const r = retanguloEmPixels(caixa, meta.width ?? 1, meta.height ?? 1);
  return sharp(jpeg).extract(r).jpeg({ quality: 85 }).toBuffer();
}
