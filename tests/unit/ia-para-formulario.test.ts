import { describe, expect, it } from "vitest";
import { paraValoresDoFormulario } from "@/lib/ia/para-formulario";
import { EXTRACAO_SIMULADA } from "@/lib/ia/simulada";
import type { ReceitaExtraida } from "@/lib/ia/esquema";

const base = (): ReceitaExtraida => structuredClone(EXTRACAO_SIMULADA.receitas[0]);
const casadosSimulados = [
  { ingrediente_id: 7, nome: "fubá" },
  { nome_sugerido: "açúcar cristal" },
  { ingrediente_id: 9, nome: "ovo" },
  { nome_sugerido: "erva-doce selvagem" },
];

describe("paraValoresDoFormulario", () => {
  it("mapeia os campos da receita para o formulário", () => {
    const { valores } = paraValoresDoFormulario(base(), casadosSimulados);
    expect(valores).toMatchObject({
      titulo: "Bolo de fubá da vovó", paisCodigo: "BR", tipo: "doce", categoria: "sobremesa", porcoes: "10",
      tempoPreparo: "15", tempoCozimento: "40", dificuldade: "facil", dicas: "Sirva morno, com café.",
    });
    expect(valores.nomeOriginal).toBeUndefined();
    expect(valores.passos).toEqual(base().passos);
  });

  it("liga os ingredientes casados com quantidade e unidade, e separa os sugeridos", () => {
    const { valores, sugeridos } = paraValoresDoFormulario(base(), casadosSimulados);
    expect(valores.ingredientes).toEqual([
      { id: 7, nome: "fubá", qtd: "2", un: "xícaras", obs: "", opc: false },
      { id: 9, nome: "ovo", qtd: "3", un: "", obs: "", opc: false },
    ]);
    expect(sugeridos).toEqual([
      { nome: "açúcar cristal", quantidade: 1, unidade: "xícara" },
      { nome: "erva-doce selvagem", quantidade: 1, unidade: "colher" },
    ]);
  });

  it("repassa os campos incertos", () => {
    expect(paraValoresDoFormulario(base(), casadosSimulados).incertos).toEqual(["porcoes"]);
  });

  it("quantidade decimal usa vírgula e ingrediente repetido entra uma vez só", () => {
    const r = base();
    r.ingredientes[0].quantidade = 1.5;
    const { valores } = paraValoresDoFormulario(r, [casadosSimulados[0], casadosSimulados[1], { ingrediente_id: 7, nome: "fubá" }, casadosSimulados[3]]);
    expect(valores.ingredientes?.map((i) => [i.id, i.qtd])).toEqual([[7, "1,5"]]);
  });

  it("valor fora dos limites do formulário fica vazio e vira incerto", () => {
    const r = base();
    r.porcoes = 500;
    r.tempo_preparo_min = 3000;
    r.campos_incertos = [];
    const { valores, incertos } = paraValoresDoFormulario(r, casadosSimulados);
    expect(valores.porcoes).toBeUndefined();
    expect(valores.tempoPreparo).toBeUndefined();
    expect(incertos).toEqual(["porcoes", "tempo_preparo_min"]);
  });

  it("corta textos ao tamanho que o formulário aceita e ignora passos curtos demais", () => {
    const r = base();
    r.titulo = "x".repeat(200);
    r.ingredientes[0].unidade = "colheres de sopa bem cheias";
    r.passos = ["ok", "Misture tudo muito bem."];
    const { valores } = paraValoresDoFormulario(r, casadosSimulados);
    expect(valores.titulo).toHaveLength(120);
    expect(valores.ingredientes?.[0].un).toHaveLength(20);
    expect(valores.passos).toEqual(["Misture tudo muito bem."]);
  });
});
