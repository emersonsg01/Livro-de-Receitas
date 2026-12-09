import { describe, expect, it } from "vitest";
import { lerFiltros, maxFaltando, paraQuery } from "@/lib/receitas/filtros";

describe("lerFiltros (Review Focus 3: valores inválidos são ignorados)", () => {
  it("ing: só inteiros positivos, sem repetição", () => expect(lerFiltros({ ing: "3,abc,3,-1,7" }).ing).toEqual([3, 7]));
  it("ing: no máximo 20", () => expect(lerFiltros({ ing: Array.from({ length: 30 }, (_, i) => i + 1).join(",") }).ing).toHaveLength(20));
  it("ing: aceita parâmetro repetido", () => expect(lerFiltros({ ing: ["3", "7"] }).ing).toEqual([3, 7]));
  it("faltando negativo → padrão", () => expect(lerFiltros({ faltando: "-5" }).faltando).toBeNull());
  it("faltando acima de 10 → padrão", () => expect(lerFiltros({ faltando: "99" }).faltando).toBeNull());
  it("faltando 0 vale", () => expect(lerFiltros({ faltando: "0" }).faltando).toBe(0));
  it("tipo inválido → null", () => expect(lerFiltros({ tipo: "xyz" }).tipo).toBeNull());
  it("tipo válido", () => expect(lerFiltros({ tipo: "doce" }).tipo).toBe("doce"));
  it("categoria inválida → null", () => expect(lerFiltros({ categoria: "pizza" }).categoria).toBeNull());
  it("país em minúsculas → null", () => expect(lerFiltros({ pais: "br" }).pais).toBeNull());
  it("país válido", () => expect(lerFiltros({ pais: "BR" }).pais).toBe("BR"));
  it("continente inválido → null", () => expect(lerFiltros({ continente: "abc" }).continente).toBeNull());
  it("tempo só 30/60/120", () => {
    expect(lerFiltros({ tempo: "60" }).tempo).toBe(60);
    expect(lerFiltros({ tempo: "45" }).tempo).toBeNull();
  });
  it("página mínima 1", () => expect(lerFiltros({ pagina: "0" }).pagina).toBe(1));
  it("termo cortado em 80", () => expect(lerFiltros({ termo: "a".repeat(200) }).termo).toHaveLength(80));
  it("básicos só com 1", () => {
    expect(lerFiltros({ basicos: "1" }).basicos).toBe(true);
    expect(lerFiltros({}).basicos).toBe(false);
  });
});

describe("paraQuery", () => {
  it("ida e volta", () => {
    const q = new URLSearchParams(paraQuery(lerFiltros({ ing: "3,7", faltando: "0", tipo: "doce" })));
    expect(q.get("ing")).toBe("3,7");
    expect(q.get("faltando")).toBe("0");
    expect(q.get("tipo")).toBe("doce");
  });
  it("omite padrões", () => expect(paraQuery(lerFiltros({}))).toBe(""));
  it("muda a página", () => expect(new URLSearchParams(paraQuery({ ...lerFiltros({ termo: "arroz" }), pagina: 2 })).get("pagina")).toBe("2"));
});

describe("maxFaltando (revisão final: 'Qualquer' não tem teto)", () => {
  it("sem ingredientes não limita", () => {
    expect(maxFaltando(lerFiltros({}))).toBeUndefined();
  });
  it("padrão é 2 com ingredientes", () => {
    expect(maxFaltando(lerFiltros({ ing: "1" }))).toBe(2);
  });
  it("'Qualquer' (faltando=10) vira sem limite", () => {
    expect(maxFaltando(lerFiltros({ ing: "1", faltando: "10" }))).toBeNull();
  });
  it("valores explícitos abaixo do teto passam", () => {
    expect(maxFaltando(lerFiltros({ ing: "1", faltando: "0" }))).toBe(0);
  });
});

describe("faixaDaPagina (\"Mais receitas\" acrescenta em vez de trocar)", () => {
  it("cada página traz desde o começo até o fim dela", async () => {
    const { faixaDaPagina, POR_PAGINA } = await import("@/lib/receitas/filtros");
    expect(faixaDaPagina(1)).toEqual({ limite: POR_PAGINA, deslocamento: 0 });
    expect(faixaDaPagina(3)).toEqual({ limite: 3 * POR_PAGINA, deslocamento: 0 });
  });
  it("depois de 4 páginas a janela anda, para a página não crescer sem fim", async () => {
    const { faixaDaPagina, POR_PAGINA } = await import("@/lib/receitas/filtros");
    expect(faixaDaPagina(4)).toEqual({ limite: 4 * POR_PAGINA, deslocamento: 0 });
    expect(faixaDaPagina(6)).toEqual({ limite: 4 * POR_PAGINA, deslocamento: 2 * POR_PAGINA });
  });
});

describe("escaparLike", () => {
  it("%, _ e \ viram literais na busca por nome", async () => {
    const { escaparLike } = await import("@/lib/receitas/filtros");
    const b = String.fromCharCode(92);
    expect(escaparLike("100%")).toBe("100" + b + "%");
    expect(escaparLike("a_b")).toBe("a" + b + "_b");
    expect(escaparLike(b)).toBe(b + b);
    expect(escaparLike("pão de queijo")).toBe("pão de queijo");
  });
});
