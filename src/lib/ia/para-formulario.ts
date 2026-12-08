import type { LinhaIngrediente, ValoresReceita } from "@/components/receitas/FormReceita";
import type { ReceitaExtraida } from "./esquema";

/** Resultado de casarIngredientes, já com o nome canônico de quem casou (para mostrar no formulário). */
export type CasadoComNome = { ingrediente_id: number; nome: string } | { nome_sugerido: string };

export type Sugerido = { nome: string; quantidade: number | null; unidade: string | null };

const corta = (s: string | null | undefined, max: number) => {
  const t = s?.trim();
  return t ? t.slice(0, max) : undefined;
};

/**
 * Receita lida pela IA → valores iniciais do formulário. Ingredientes ligados ao cadastro entram como
 * linhas; os que não casaram vão como sugestões para a moderação. Números fora dos limites do formulário
 * ficam em branco e marcados como incertos.
 */
export function paraValoresDoFormulario(
  receita: ReceitaExtraida,
  casados: CasadoComNome[],
): { valores: ValoresReceita; sugeridos: Sugerido[]; incertos: string[] } {
  const incertos = new Set(receita.campos_incertos);
  const numero = (v: number | null, min: number, max: number, campo: string) => {
    if (v === null) return undefined;
    if (v < min || v > max) {
      incertos.add(campo);
      return undefined;
    }
    return String(Math.round(v));
  };

  const linhas: LinhaIngrediente[] = [];
  const sugeridos: Sugerido[] = [];
  receita.ingredientes.forEach((i, n) => {
    const c = casados[n];
    if (!c) return;
    if ("ingrediente_id" in c) {
      if (linhas.some((l) => l.id === c.ingrediente_id)) return;
      linhas.push({
        id: c.ingrediente_id, nome: c.nome,
        qtd: i.quantidade === null ? "" : String(i.quantidade).replace(".", ","),
        un: corta(i.unidade, 20) ?? "", obs: corta(i.observacao, 80) ?? "", opc: i.opcional,
      });
    } else if (sugeridos.length < 50) {
      sugeridos.push({ nome: c.nome_sugerido.slice(0, 80), quantidade: i.quantidade, unidade: corta(i.unidade, 40) ?? null });
    }
  });

  const valores: ValoresReceita = {
    titulo: corta(receita.titulo, 120),
    nomeOriginal: corta(receita.nome_original, 120),
    paisCodigo: receita.pais_codigo ?? undefined,
    tipo: receita.tipo,
    categoria: receita.categoria,
    porcoes: numero(receita.porcoes, 1, 100, "porcoes"),
    tempoPreparo: numero(receita.tempo_preparo_min, 0, 1440, "tempo_preparo_min"),
    tempoCozimento: numero(receita.tempo_cozimento_min, 0, 1440, "tempo_cozimento_min"),
    dificuldade: receita.dificuldade ?? undefined,
    dicas: corta(receita.dicas, 1000),
    ingredientes: linhas,
    passos: receita.passos.map((p) => p.trim().slice(0, 1000)).filter((p) => p.length >= 3).slice(0, 30),
  };
  return { valores, sugeridos, incertos: [...incertos].sort() };
}
