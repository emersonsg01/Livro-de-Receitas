// @vitest-environment node
import { describe, expect, it } from "vitest";
import { custoUsd, estimarTokensImagem } from "@/lib/ia/custo";

describe("custo", () => {
  it("Claude: US$ 4 por milhão de entrada e US$ 20 por milhão de saída", () => {
    expect(custoUsd({ entrada: 1_000_000, saida: 1_000_000 }, "anthropic")).toBe(24);
  });

  it("modelo local e simulado não têm custo de API", () => {
    expect(custoUsd({ entrada: 1_000_000, saida: 1_000_000 }, "local")).toBe(0);
    expect(custoUsd({ entrada: 1_000_000, saida: 1_000_000 }, "simulado")).toBe(0);
  });

  it("imagem pequena: largura × altura / 750", () => {
    expect(estimarTokensImagem(750, 750)).toBe(750);
  });

  it("imagem grande é limitada a 1600 tokens (redução da API)", () => {
    expect(estimarTokensImagem(3136, 2000)).toBe(1600);
  });
});
