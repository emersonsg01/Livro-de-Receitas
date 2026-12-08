import { z } from "zod";
import { CATEGORIAS, DIFICULDADES } from "@/lib/receitas/tipos";
import { CAMPOS_EXTRAIVEIS } from "@/lib/ia/esquema";

const vazioParaUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const textoOpc = (max: number) => z.preprocess(vazioParaUndef, z.string().trim().max(max).optional());
const inteiroOpc = (min: number, max: number, msg: string) =>
  z.preprocess(vazioParaUndef, z.coerce.number().int(msg).min(min, msg).max(max, msg).optional());

export const ingredienteSchema = z.object({
  ingredienteId: z.coerce.number().int().positive(),
  quantidade: z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.replace(",", ".")) : v),
    z.coerce.number().positive("Quantidade inválida.").max(100000).optional(),
  ),
  unidade: textoOpc(20),
  observacao: textoOpc(80),
  opcional: z.boolean(),
});

const sugeridoSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  quantidade: z.preprocess(
    (v) => (typeof v === "string" ? (v.trim() === "" ? undefined : v.replace(",", ".")) : v),
    z.coerce.number().positive().max(100000).optional().catch(undefined),
  ),
  unidade: z.preprocess(vazioParaUndef, z.string().trim().max(40).optional().catch(undefined)),
});

export const receitaSchema = z.object({
  titulo: z.string().trim().min(1, "Dê um nome à receita.").min(3, "O nome precisa de pelo menos 3 letras.").max(120),
  nomeOriginal: textoOpc(120),
  descricao: textoOpc(500),
  paisCodigo: z.string().regex(/^[A-Z]{2}$/, "Escolha o país da receita."),
  tipo: z.enum(["doce", "salgado"], "Escolha doce ou salgado."),
  categoria: z.enum(CATEGORIAS as [string, ...string[]], "Escolha a categoria."),
  porcoes: inteiroOpc(1, 100, "Porções entre 1 e 100."),
  tempoPreparo: inteiroOpc(0, 1440, "Tempo entre 0 e 1440 minutos."),
  tempoCozimento: inteiroOpc(0, 1440, "Tempo entre 0 e 1440 minutos."),
  dificuldade: z.preprocess(vazioParaUndef, z.enum(DIFICULDADES as [string, ...string[]]).optional()),
  ingredientes: z.array(ingredienteSchema).max(60, "No máximo 60 ingredientes."),
  passos: z.array(z.string().trim().min(3, "Cada passo precisa de pelo menos 3 letras.").max(1000))
    .min(1, "Escreva pelo menos um passo.").max(30, "No máximo 30 passos."),
  dicas: textoOpc(1000),
  pratoId: inteiroOpc(1, 2147483647, "Prato inválido."),
  // Envio pela câmera: de onde veio, a foto da página, o que a IA marcou como incerto e os ingredientes
  // que não existem no cadastro (vão para a moderação).
  origem: z.enum(["camera"]).optional(),
  imagemOriginal: z.preprocess(vazioParaUndef, z.string().regex(/^envios\/[0-9a-f-]+\/[\w.-]+$/,"Foto da página inválida.").refine((s) => !s.includes(".."), "Foto da página inválida.").optional()),
  camposIncertos: z.array(z.string()).transform((l) => [...new Set(l.filter((c) => (CAMPOS_EXTRAIVEIS as readonly string[]).includes(c)))]).optional(),
  sugeridos: z.array(sugeridoSchema).max(50).optional(),
}).superRefine((r, ctx) => {
  if (r.ingredientes.length + (r.sugeridos?.length ?? 0) === 0) {
    ctx.addIssue({ code: "custom", path: ["ingredientes"], message: "Adicione pelo menos um ingrediente." });
  }
});

export type ReceitaValida = z.infer<typeof receitaSchema>;

const todos = (f: FormData, k: string) => f.getAll(k).map((v) => (typeof v === "string" ? v : ""));
const um = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/** Converte o FormData do formulário (campos repetidos em paralelo) no objeto que o schema valida. */
export function lerFormReceita(f: FormData): unknown {
  const ids = todos(f, "ing_id");
  const [qtd, un, obs, opc] = ["ing_qtd", "ing_un", "ing_obs", "ing_opc"].map((k) => todos(f, k));
  const ingredientes = ids
    .map((id, i) => ({ id: id.trim(), i }))
    .filter((x) => x.id !== "")
    .map(({ id, i }) => ({
      ingredienteId: id, quantidade: qtd[i] ?? "", unidade: un[i] ?? "", observacao: obs[i] ?? "", opcional: opc[i] === "1",
    }));
  const r: Record<string, unknown> = {
    titulo: um(f, "titulo"), nomeOriginal: um(f, "nomeOriginal"), descricao: um(f, "descricao"),
    paisCodigo: um(f, "paisCodigo").toUpperCase(), tipo: um(f, "tipo"), categoria: um(f, "categoria"),
    porcoes: um(f, "porcoes"), tempoPreparo: um(f, "tempoPreparo"), tempoCozimento: um(f, "tempoCozimento"),
    dificuldade: um(f, "dificuldade"), ingredientes,
    passos: todos(f, "passo").map((p) => p.trim()).filter((p) => p !== ""),
    dicas: um(f, "dicas"), pratoId: um(f, "pratoId"),
  };
  if (um(f, "origem") === "camera") {
    const [nomes, qtds, uns] = ["sug_nome", "sug_qtd", "sug_un"].map((k) => todos(f, k));
    Object.assign(r, {
      origem: "camera",
      imagemOriginal: um(f, "imagem_original"),
      camposIncertos: todos(f, "incertos"),
      sugeridos: nomes.map((nome, i) => ({ nome, quantidade: qtds[i] ?? "", unidade: uns[i] ?? "" })).filter((s) => s.nome.trim() !== ""),
    });
  }
  return r;
}

/** Payload (jsonb) de enviar_receita / salvar_receita_moderacao. */
export function paraPayload(r: ReceitaValida, revisaoDe?: number): Record<string, unknown> {
  const p: Record<string, unknown> = {
    titulo: r.titulo, nome_original: r.nomeOriginal ?? null, descricao: r.descricao ?? null, pais_codigo: r.paisCodigo,
    tipo: r.tipo, categoria: r.categoria, porcoes: r.porcoes ?? null, tempo_preparo_min: r.tempoPreparo ?? null,
    tempo_cozimento_min: r.tempoCozimento ?? null, dificuldade: r.dificuldade ?? null, passos: r.passos,
    dicas: r.dicas ?? null, prato_id: r.pratoId ?? null,
    ingredientes: r.ingredientes.map((i) => ({
      ingrediente_id: i.ingredienteId, quantidade: i.quantidade ?? null, unidade: i.unidade ?? null,
      observacao: i.observacao ?? null, opcional: i.opcional,
    })),
  };
  if (r.origem) {
    p.origem = r.origem;
    p.imagem_original = r.imagemOriginal ?? null;
    p.campos_incertos = r.camposIncertos ?? [];
    p.sugeridos = (r.sugeridos ?? []).map((s) => ({ nome: s.nome, quantidade: s.quantidade ?? null, unidade: s.unidade ?? null }));
  }
  if (revisaoDe !== undefined) p.revisao_de = revisaoDe;
  return p;
}

/** Primeira mensagem de erro por campo (para mostrar ao lado do campo). */
export function errosPorCampo(e: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of e.issues) {
    const k = String(i.path[0] ?? "geral");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
