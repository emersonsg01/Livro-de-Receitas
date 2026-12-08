/** URL pública de uma imagem guardada como "fotos/<caminho>" (ou já absoluta). Null para outros buckets. */
export function urlPublica(imagem: string | null | undefined): string | null {
  if (!imagem) return null;
  if (/^https?:\/\//.test(imagem)) return imagem;
  if (!imagem.startsWith("fotos/")) return null;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${imagem}`;
}
