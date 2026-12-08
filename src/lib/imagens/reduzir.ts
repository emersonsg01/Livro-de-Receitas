/** Dimensões com o maior lado limitado a `max`, mantendo a proporção (nunca aumenta). */
export function dimensoesReduzidas(l: number, a: number, max = 1600): { l: number; a: number } {
  const maior = Math.max(l, a);
  if (maior <= max) return { l, a };
  const f = max / maior;
  return { l: Math.round(l * f), a: Math.round(a * f) };
}

/** Reduz e comprime a foto no navegador (JPEG 0,85). Se algo falhar, devolve o arquivo original. */
export async function reduzirImagem(arquivo: File, max = 1600): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(arquivo);
    const { l, a } = dimensoesReduzidas(bitmap.width, bitmap.height, max);
    const canvas = document.createElement("canvas");
    canvas.width = l;
    canvas.height = a;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, l, a);
    bitmap.close();
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    return blob ?? arquivo;
  } catch {
    return arquivo;
  }
}
