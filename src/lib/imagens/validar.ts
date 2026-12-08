export const TIPOS_IMAGEM = ["image/jpeg", "image/png", "image/webp"] as const;
export const TAMANHO_MAX_IMAGEM = 5 * 1024 * 1024;

/** Mensagem de erro para o arquivo, ou null se ele pode ser enviado. */
export function validarArquivoImagem(tipo: string, tamanho: number): string | null {
  if (!tamanho) return "Escolha uma foto.";
  if (!(TIPOS_IMAGEM as readonly string[]).includes(tipo)) return "Envie uma foto em JPG, PNG ou WebP.";
  if (tamanho > TAMANHO_MAX_IMAGEM) return "A foto pode ter até 5 MB.";
  return null;
}
