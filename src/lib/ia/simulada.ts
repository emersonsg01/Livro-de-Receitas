import type { ExtracaoBruta } from "./esquema";
import type { ProvedorIA } from "./tipos";

/** Extração fixa do modo IA_SIMULADA (testes e demonstração; bloqueado em produção). */
export const EXTRACAO_SIMULADA: ExtracaoBruta = {
  receitas: [{
    titulo: "Bolo de fubá da vovó",
    nome_original: null,
    pais_codigo: "BR",
    tipo: "doce",
    categoria: "sobremesa",
    porcoes: 10,
    tempo_preparo_min: 15,
    tempo_cozimento_min: 40,
    dificuldade: "facil",
    ingredientes: [
      { texto_original: "2 xícaras de fubá", nome: "fubá", quantidade: 2, unidade: "xícaras", observacao: null, opcional: false },
      { texto_original: "1 xícara de açúcar", nome: "açúcar", quantidade: 1, unidade: "xícara", observacao: null, opcional: false },
      { texto_original: "3 ovos", nome: "ovo", quantidade: 3, unidade: null, observacao: null, opcional: false },
      { texto_original: "1 colher de erva-doce selvagem", nome: "erva-doce selvagem", quantidade: 1, unidade: "colher", observacao: null, opcional: true },
    ],
    passos: ["Bata os ovos com o açúcar até clarear.", "Junte o fubá aos poucos, mexendo sempre.", "Asse em forma untada a 180 °C por cerca de 40 minutos."],
    dicas: "Sirva morno, com café.",
    campos_incertos: ["porcoes"],
    prato_sugerido: "Bolo de fubá",
    foto: { x: 0.1, y: 0.1, largura: 0.4, altura: 0.3 },
    continua_na_proxima_pagina: false,
  }],
};

export function provedorSimulado(): ProvedorIA {
  return {
    nome: "simulado",
    modelo: "simulado",
    paraleloPadrao: 3,
    gerar: async () => ({ bruto: structuredClone(EXTRACAO_SIMULADA), parada: "ok", uso: { entrada: 1000, saida: 500 } }),
  };
}
