// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { PDFDocument, rgb } from "pdf-lib";
import { lerPaginas, TIPOS_ACEITOS } from "@/lib/ia/arquivos";
import { recortarFoto, retanguloEmPixels } from "@/lib/ia/recorte";

async function png(largura: number, altura: number) {
  return sharp({ create: { width: largura, height: altura, channels: 3, background: { r: 200, g: 120, b: 60 } } }).png().toBuffer();
}

describe("lerPaginas", () => {
  it("aceita os formatos da spec", () => {
    expect(TIPOS_ACEITOS).toEqual([".jpg", ".jpeg", ".png", ".heic", ".pdf"]);
  });

  it("imagem grande vira uma página JPEG com no máximo 1568 px", async () => {
    const [p, ...resto] = await lerPaginas(await png(4000, 3000), ".png");
    expect(resto).toHaveLength(0);
    expect(p.tipo).toBe("image/jpeg");
    expect([p.largura, p.altura, p.numero]).toEqual([1568, 1176, 1]);
    const meta = await sharp(p.bytes).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 1568, 1176]);
    expect(Buffer.from(p.base64, "base64").equals(p.bytes)).toBe(true);
  });

  it("imagem pequena não é ampliada", async () => {
    const [p] = await lerPaginas(await png(800, 600), ".jpg");
    expect([p.largura, p.altura]).toEqual([800, 600]);
  });

  it("PDF vira uma página JPEG por folha", async () => {
    const doc = await PDFDocument.create();
    for (const cor of [rgb(1, 0, 0), rgb(0, 0, 1)]) {
      const folha = doc.addPage([595, 842]); // A4 em pontos
      folha.drawRectangle({ x: 50, y: 50, width: 200, height: 200, color: cor });
    }
    const paginas = await lerPaginas(Buffer.from(await doc.save()), ".pdf");
    expect(paginas.map((p) => [p.numero, p.tipo])).toEqual([[1, "image/jpeg"], [2, "image/jpeg"]]);
    expect(Math.max(paginas[0].largura, paginas[0].altura)).toBeLessThanOrEqual(1568);
    expect(paginas[0].altura).toBeGreaterThan(paginas[0].largura);
  });

  it("formato fora da lista é recusado", async () => {
    await expect(lerPaginas(Buffer.from("GIF89a"), ".gif")).rejects.toThrow("Formato não suportado: .gif");
  });
});

describe("recorte da foto", () => {
  it("converte a caixa em pixels, sem passar da borda", () => {
    expect(retanguloEmPixels({ x: 0.9, y: 0.9, largura: 0.5, altura: 0.5 }, 1000, 800)).toEqual({ left: 900, top: 720, width: 100, height: 80 });
    expect(retanguloEmPixels({ x: 0.1, y: 0.25, largura: 0.5, altura: 0.5 }, 1000, 800)).toEqual({ left: 100, top: 200, width: 500, height: 400 });
  });

  it("recorta a área como JPEG", async () => {
    const jpeg = await sharp(await png(1000, 800)).jpeg().toBuffer();
    const foto = await recortarFoto(jpeg, { x: 0.1, y: 0.25, largura: 0.5, altura: 0.5 });
    const meta = await sharp(foto).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(["jpeg", 500, 400]);
  });
});
