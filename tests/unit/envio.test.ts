import { describe, expect, it } from "vitest";
import { lerFormReceita, paraPayload, receitaSchema } from "@/lib/receitas/envio";

function form(extra: Record<string, string | string[]> = {}): FormData {
  const f = new FormData();
  const base: Record<string, string | string[]> = {
    titulo: "Cuscuz paulista", paisCodigo: "BR", tipo: "salgado", categoria: "prato_principal",
    ing_id: ["10", "20"], ing_qtd: ["1,5", ""], ing_un: ["xícara", ""], ing_obs: ["", "picado"], ing_opc: ["", "1"],
    passo: ["Hidrate a farinha.", "  ", "Cozinhe no vapor."],
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
}

describe("lerFormReceita + receitaSchema", () => {
  it("aceita a receita mínima e monta as listas na ordem", () => {
    const r = receitaSchema.parse(lerFormReceita(form()));
    expect(r.titulo).toBe("Cuscuz paulista");
    expect(r.ingredientes).toEqual([
      { ingredienteId: 10, quantidade: 1.5, unidade: "xícara", observacao: undefined, opcional: false },
      { ingredienteId: 20, quantidade: undefined, unidade: undefined, observacao: "picado", opcional: true },
    ]);
    expect(r.passos).toEqual(["Hidrate a farinha.", "Cozinhe no vapor."]);
  });

  it("recusa sem ingredientes", () => {
    const r = receitaSchema.safeParse(lerFormReceita(form({ ing_id: [], ing_qtd: [], ing_un: [], ing_obs: [], ing_opc: [] })));
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContain("Adicione pelo menos um ingrediente.");
  });

  it("recusa quando todos os passos estão vazios", () => {
    const r = receitaSchema.safeParse(lerFormReceita(form({ passo: [" ", ""] })));
    expect(r.error?.issues.map((i) => i.message)).toContain("Escreva pelo menos um passo.");
  });

  it("recusa título vazio", () => {
    const r = receitaSchema.safeParse(lerFormReceita(form({ titulo: "  " })));
    expect(r.error?.issues.map((i) => i.message)).toContain("Dê um nome à receita.");
  });

  it("ignora linhas de ingrediente sem id escolhido", () => {
    const r = receitaSchema.parse(lerFormReceita(form({ ing_id: ["10", ""], ing_qtd: ["", ""], ing_un: ["", ""], ing_obs: ["", ""], ing_opc: ["", ""] })));
    expect(r.ingredientes).toHaveLength(1);
  });
});

describe("paraPayload", () => {
  it("usa as chaves do enviar_receita e só põe revisao_de quando informado", () => {
    const r = receitaSchema.parse(lerFormReceita(form()));
    const p = paraPayload(r);
    expect(p).toMatchObject({ titulo: "Cuscuz paulista", pais_codigo: "BR", tipo: "salgado", categoria: "prato_principal" });
    expect((p.ingredientes as { ingrediente_id: number }[])[0].ingrediente_id).toBe(10);
    expect("revisao_de" in p).toBe(false);
    expect(paraPayload(r, 7).revisao_de).toBe(7);
  });
});
