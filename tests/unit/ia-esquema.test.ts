// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPOS_EXTRAIVEIS, normalizarExtracao, type ExtracaoBruta, type ReceitaBruta } from "@/lib/ia/esquema";

const PAISES = new Set(["BR", "PT", "IT"]);

function receita(extra: Partial<ReceitaBruta> = {}): ReceitaBruta {
  return {
    titulo: "Bolo de fubá", nome_original: null, pais_codigo: "BR", tipo: "doce", categoria: "sobremesa",
    porcoes: 8, tempo_preparo_min: 15, tempo_cozimento_min: 40, dificuldade: "facil",
    ingredientes: [{ texto_original: "2 xícaras de fubá", nome: "fubá", quantidade: 2, unidade: "xícaras", observacao: null, opcional: false }],
    passos: ["Misture.", "Asse."], dicas: null, campos_incertos: [], prato_sugerido: null, foto: null,
    continua_na_proxima_pagina: false, ...extra,
  };
}
const extracao = (...receitas: ReceitaBruta[]): ExtracaoBruta => ({ receitas });

describe("normalizarExtracao", () => {
  it("mantém uma receita válida", () => {
    const r = normalizarExtracao(extracao(receita()), PAISES).receitas[0];
    expect(r.titulo).toBe("Bolo de fubá");
    expect(r.campos_incertos).toEqual([]);
  });

  it("descarta campos incertos fora da lista e ordena", () => {
    const r = normalizarExtracao(extracao(receita({ campos_incertos: ["passos", "inventado", "titulo", "titulo"] })), PAISES).receitas[0];
    expect(r.campos_incertos).toEqual(["passos", "titulo"]);
  });

  it("país desconhecido vira null e marca pais incerto", () => {
    const r = normalizarExtracao(extracao(receita({ pais_codigo: "XX" })), PAISES).receitas[0];
    expect(r.pais_codigo).toBeNull();
    expect(r.campos_incertos).toContain("pais");
  });

  it("aceita código de país em minúsculas", () => {
    expect(normalizarExtracao(extracao(receita({ pais_codigo: "it" })), PAISES).receitas[0].pais_codigo).toBe("IT");
  });

  it("número negativo ou absurdo vira null e incerto", () => {
    const r = normalizarExtracao(extracao(receita({ porcoes: -2, tempo_preparo_min: 99999, tempo_cozimento_min: 12.6 })), PAISES).receitas[0];
    expect(r.porcoes).toBeNull();
    expect(r.tempo_preparo_min).toBeNull();
    expect(r.tempo_cozimento_min).toBe(13);
    expect(r.campos_incertos).toEqual(["porcoes", "tempo_preparo_min"]);
  });

  it("porções abaixo de 1 (o banco exige > 0) vira null e incerto; tempo 0 continua válido", () => {
    for (const porcoes of [0, 0.4]) {
      const r = normalizarExtracao(extracao(receita({ porcoes, tempo_preparo_min: 0 })), PAISES).receitas[0];
      expect(r.porcoes).toBeNull();
      expect(r.tempo_preparo_min).toBe(0);
      expect(r.campos_incertos).toContain("porcoes");
    }
  });

  it("quantidade negativa vira null e marca ingredientes; ingrediente sem nome sai", () => {
    const r = normalizarExtracao(extracao(receita({ ingredientes: [
      { texto_original: "-1 ovo", nome: "ovo", quantidade: -1, unidade: null, observacao: null, opcional: false },
      { texto_original: "???", nome: "  ", quantidade: null, unidade: null, observacao: null, opcional: false },
    ] })), PAISES).receitas[0];
    expect(r.ingredientes).toHaveLength(1);
    expect(r.ingredientes[0].quantidade).toBeNull();
    expect(r.campos_incertos).toContain("ingredientes");
  });

  it("descarta receita sem título, ou sem passos e sem ingredientes", () => {
    const n = normalizarExtracao(extracao(receita({ titulo: "  " }), receita({ passos: [" "], ingredientes: [] }), receita()), PAISES);
    expect(n.receitas).toHaveLength(1);
  });

  it("foto fora da imagem ou minúscula vira null", () => {
    const fora = normalizarExtracao(extracao(receita({ foto: { x: 0.8, y: 0.1, largura: 0.5, altura: 0.3 } })), PAISES).receitas[0];
    const minuscula = normalizarExtracao(extracao(receita({ foto: { x: 0.1, y: 0.1, largura: 0.05, altura: 0.05 } })), PAISES).receitas[0];
    const boa = normalizarExtracao(extracao(receita({ foto: { x: 0.1, y: 0.5, largura: 0.6, altura: 0.4 } })), PAISES).receitas[0];
    expect(fora.foto).toBeNull();
    expect(minuscula.foto).toBeNull();
    expect(boa.foto).toEqual({ x: 0.1, y: 0.5, largura: 0.6, altura: 0.4 });
  });
});

describe("CAMPOS_EXTRAIVEIS", () => {
  it("é igual à lista do banco (campos_extraiveis)", () => {
    const sql = readFileSync("supabase/migrations/20261207000008_extracao.sql", "utf8");
    const lista = sql.match(/select array\[([^\]]+)\]/)![1].match(/'([^']+)'/g)!.map((s) => s.slice(1, -1));
    expect([...CAMPOS_EXTRAIVEIS]).toEqual(lista);
  });
});
