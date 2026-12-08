import sharp from "sharp";
import type { Pagina } from "./tipos";

export const TIPOS_ACEITOS = [".jpg", ".jpeg", ".png", ".heic", ".pdf"] as const;

/** Maior lado enviado à IA, em pixels (o que a API de visão aproveita sem reduzir de novo). */
export const LADO_MAXIMO = 1568;
const DPI_PDF = 150;

export type PaginaArquivo = Pagina & { numero: number; largura: number; altura: number; bytes: Buffer };

async function paraJpeg(entrada: Buffer, numero: number): Promise<PaginaArquivo> {
  const { data, info } = await sharp(entrada)
    .rotate() // respeita a orientação EXIF de fotos de celular
    .resize({ width: LADO_MAXIMO, height: LADO_MAXIMO, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  return { tipo: "image/jpeg", base64: data.toString("base64"), bytes: data, largura: info.width, altura: info.height, numero };
}

async function heicParaJpeg(dados: Buffer): Promise<Buffer> {
  const { default: converter } = await import("heic-convert");
  return Buffer.from(await converter({ buffer: new Uint8Array(dados), format: "JPEG", quality: 0.92 }));
}

/** Renderiza cada folha do PDF como imagem (pdf.js + canvas nativo), para qualquer provedor ler. */
async function pdfParaImagens(dados: Buffer): Promise<Buffer[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const { createCanvas } = await import("@napi-rs/canvas");
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(dados), useSystemFonts: true });
  try {
    const doc = await tarefa.promise;
    const imagens: Buffer[] = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const folha = await doc.getPage(i);
      const viewport = folha.getViewport({ scale: DPI_PDF / 72 });
      const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await folha.render({ canvas: canvas as never, canvasContext: ctx as never, viewport }).promise;
      imagens.push(await canvas.encode("png"));
      folha.cleanup();
    }
    return imagens;
  } finally {
    await tarefa.destroy();
  }
}

/** Lê um arquivo de página (JPG, PNG, HEIC ou PDF) e devolve as páginas como JPEG de até 1568 px. */
export async function lerPaginas(dados: Buffer, extensao: string): Promise<PaginaArquivo[]> {
  const ext = extensao.toLowerCase();
  if (!(TIPOS_ACEITOS as readonly string[]).includes(ext)) throw new Error(`Formato não suportado: ${ext}`);
  if (ext === ".pdf") {
    const imagens = await pdfParaImagens(dados);
    return Promise.all(imagens.map((img, i) => paraJpeg(img, i + 1)));
  }
  return [await paraJpeg(ext === ".heic" ? await heicParaJpeg(dados) : dados, 1)];
}
