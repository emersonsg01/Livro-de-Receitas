import type { ReceitaCompleta } from "@/lib/receitas/consultas";
import type { ValoresReceita } from "@/components/receitas/FormReceita";

const txt = (v: number | string | null | undefined) => (v == null ? undefined : String(v));

/** Valores iniciais do FormReceita a partir de uma receita existente. */
export function valoresDaReceita(r: ReceitaCompleta): ValoresReceita {
  return {
    titulo: r.titulo, nomeOriginal: r.nome_original ?? undefined, descricao: r.descricao ?? undefined,
    paisCodigo: r.pais?.codigo?.trim(), tipo: r.tipo, categoria: r.categoria, porcoes: txt(r.porcoes),
    tempoPreparo: txt(r.tempo_preparo_min), tempoCozimento: txt(r.tempo_cozimento_min), dificuldade: r.dificuldade ?? undefined,
    dicas: r.dicas ?? undefined, pratoId: txt(r.prato?.id),
    ingredientes: r.ingredientes.map((i) => ({
      id: i.id, nome: i.nome, qtd: i.quantidade == null ? "" : String(i.quantidade).replace(".", ","),
      un: i.unidade ?? "", obs: i.observacao ?? "", opc: i.opcional,
    })),
    passos: r.passos,
  };
}
