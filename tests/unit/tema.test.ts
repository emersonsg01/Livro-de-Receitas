import { describe, expect, test } from "vitest";
import { resolverModo, normalizarTema, normalizarAparencia } from "@/lib/tema/tema";

describe("resolverModo", () => {
  test("claro fixo", () => expect(resolverModo("claro", true)).toBe("claro"));
  test("escuro fixo", () => expect(resolverModo("escuro", false)).toBe("escuro"));
  test("auto segue o sistema", () => {
    expect(resolverModo("auto", true)).toBe("escuro");
    expect(resolverModo("auto", false)).toBe("claro");
  });
});

test("valores inválidos voltam ao padrão", () => {
  expect(normalizarTema("roxo")).toBe("terracota");
  expect(normalizarAparencia(null)).toBe("auto");
});

test("valores válidos são mantidos", () => {
  expect(normalizarTema("ervas")).toBe("ervas");
  expect(normalizarAparencia("escuro")).toBe("escuro");
});
