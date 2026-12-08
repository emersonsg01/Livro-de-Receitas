import { describe, expect, it } from "vitest";
import { validarArquivoImagem } from "@/lib/imagens/validar";
import { dimensoesReduzidas } from "@/lib/imagens/reduzir";

describe("validarArquivoImagem", () => {
  it("recusa tipo fora da lista", () => {
    expect(validarArquivoImagem("image/gif", 10)).toBe("Envie uma foto em JPG, PNG ou WebP.");
  });
  it("recusa acima de 5 MB", () => {
    expect(validarArquivoImagem("image/jpeg", 6 * 1024 * 1024)).toBe("A foto pode ter até 5 MB.");
  });
  it("recusa arquivo vazio", () => {
    expect(validarArquivoImagem("image/jpeg", 0)).toBe("Escolha uma foto.");
  });
  it("aceita jpeg de 1 MB", () => {
    expect(validarArquivoImagem("image/jpeg", 1024 * 1024)).toBeNull();
  });
});

describe("dimensoesReduzidas", () => {
  it("reduz o maior lado para 1600 mantendo a proporção", () => {
    expect(dimensoesReduzidas(4000, 3000)).toEqual({ l: 1600, a: 1200 });
    expect(dimensoesReduzidas(3000, 4000)).toEqual({ l: 1200, a: 1600 });
  });
  it("não aumenta imagens pequenas", () => {
    expect(dimensoesReduzidas(800, 600)).toEqual({ l: 800, a: 600 });
  });
});
