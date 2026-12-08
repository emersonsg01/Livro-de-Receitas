// @vitest-environment node
import { describe, expect, it } from "vitest";
import { casarIngredientes } from "@/lib/ia/ingredientes";

const CANONICOS = [
  { id: 1, nome: "tomate", sinonimos: [] },
  { id: 2, nome: "cebolinha", sinonimos: ["cebolinha verde", "cebolinho"] },
  { id: 3, nome: "açúcar", sinonimos: [] },
  { id: 4, nome: "pão", sinonimos: [] },
];

describe("casarIngredientes", () => {
  it("liga pelo nome sem acento e sem diferença de maiúsculas", () => {
    expect(casarIngredientes([{ nome: "Acucar" }], CANONICOS)).toEqual([{ ingrediente_id: 3 }]);
  });

  it("liga pelo plural simples", () => {
    expect(casarIngredientes([{ nome: "Tomates" }], CANONICOS)).toEqual([{ ingrediente_id: 1 }]);
  });

  it("liga pelo sinônimo", () => {
    expect(casarIngredientes([{ nome: "cebolinha verde" }], CANONICOS)).toEqual([{ ingrediente_id: 2 }]);
  });

  it("sem correspondência vira sugestão com o nome lido", () => {
    expect(casarIngredientes([{ nome: " Flor de sal " }], CANONICOS)).toEqual([{ nome_sugerido: "flor de sal" }]);
  });

  it("mantém a ordem dos itens", () => {
    expect(casarIngredientes([{ nome: "pão" }, { nome: "x" }, { nome: "tomate" }], CANONICOS))
      .toEqual([{ ingrediente_id: 4 }, { nome_sugerido: "x" }, { ingrediente_id: 1 }]);
  });
});
