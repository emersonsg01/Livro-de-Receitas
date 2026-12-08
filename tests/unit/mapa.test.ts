import { describe, expect, it } from "vitest";
import { bandeira, pinosDoPrato, projetar } from "@/lib/receitas/mapa";

describe("projetar (equirretangular, em %)", () => {
  it("centro", () => expect(projetar(0, 0)).toEqual({ x: 50, y: 50 }));
  it("canto nordeste", () => expect(projetar(90, 180)).toEqual({ x: 100, y: 0 }));
  it("limita fora da faixa", () => expect(projetar(-120, 500)).toEqual({ x: 100, y: 100 }));
});

describe("pinosDoPrato (Review Focus 5)", () => {
  const coords = (c: string) => ({ BR: { lat: -10, lng: -55 }, ES: { lat: 40, lng: -4 } } as Record<string, { lat: number; lng: number }>)[c] ?? null;

  it("ignora variação sem país ou país sem coordenada", () => {
    const p = pinosDoPrato([
      { slug: "a", titulo: "A", paisCodigo: null },
      { slug: "b", titulo: "B", paisCodigo: "XX" },
      { slug: "c", titulo: "C", paisCodigo: "ES" },
    ], coords);
    expect(p.map((x) => x.slug)).toEqual(["c"]);
  });
  it("uma única variação gera um pino", () => expect(pinosDoPrato([{ slug: "g", titulo: "G", paisCodigo: "BR" }], coords)).toHaveLength(1));
  it("mesmo país não sobrepõe", () => {
    const p = pinosDoPrato([
      { slug: "a", titulo: "A", paisCodigo: "BR" },
      { slug: "b", titulo: "B", paisCodigo: "BR" },
    ], coords);
    expect(p[0].y).not.toBe(p[1].y);
  });
  it("países vizinhos (Espanha e Portugal) não sobrepõem", () => {
    const viz = (c: string) => ({ ES: { lat: 40, lng: -4 }, PT: { lat: 39.5, lng: -8 } } as Record<string, { lat: number; lng: number }>)[c] ?? null;
    const [a, b] = pinosDoPrato([{ slug: "a", titulo: "A", paisCodigo: "ES" }, { slug: "b", titulo: "B", paisCodigo: "PT" }], viz);
    expect(Math.abs(a.x - b.x) >= 4 || Math.abs(a.y - b.y) >= 5).toBe(true);
  });
  it("bandeira a partir do código", () => expect(bandeira("BR")).toBe("🇧🇷"));
});
