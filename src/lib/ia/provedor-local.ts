import { z } from "zod";
import { ExtracaoSchema } from "./esquema";
import { ErroExtracao } from "./extrair";
import type { ProvedorIA, Uso } from "./tipos";

export const URL_LOCAL_PADRAO = "http://localhost:1234/v1"; // LM Studio; Ollama: http://localhost:11434/v1

type OpcoesLocal = { url: string; modelo: string; chave?: string; fetch?: typeof fetch };

/** Tira o JSON de uma resposta que pode vir com texto em volta ou num bloco ```json. */
function lerJson(texto: unknown): unknown | null {
  if (typeof texto !== "string") return null;
  const bloco = texto.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidato = bloco ? bloco[1] : texto;
  const ini = candidato.indexOf("{");
  const fim = candidato.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return null;
  try {
    return JSON.parse(candidato.slice(ini, fim + 1));
  } catch {
    return null;
  }
}

type Lida = { conteudo: unknown; fim?: string; entrada: number; saida: number };
type Pedaco = {
  choices?: { message?: { content?: unknown }; delta?: { content?: string }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

/** Lê a resposta em stream (SSE) ou, se o servidor ignorar o stream, em JSON comum. */
async function lerResposta(resp: Response): Promise<Lida> {
  const uso = (p: Pedaco) => ({ entrada: p.usage?.prompt_tokens ?? 0, saida: p.usage?.completion_tokens ?? 0 });
  if (!(resp.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const p = (await resp.json()) as Pedaco;
    return { conteudo: p.choices?.[0]?.message?.content, fim: p.choices?.[0]?.finish_reason ?? undefined, ...uso(p) };
  }
  const r: Lida = { conteudo: "", entrada: 0, saida: 0 };
  for (const linha of (await resp.text()).split(/\r?\n/)) {
    const dado = linha.startsWith("data:") ? linha.slice(5).trim() : "";
    if (!dado || dado === "[DONE]") continue;
    let p: Pedaco;
    try { p = JSON.parse(dado); } catch { continue; }
    const c = p.choices?.[0];
    if (typeof c?.delta?.content === "string") r.conteudo += c.delta.content;
    if (c?.finish_reason) r.fim = c.finish_reason;
    if (p.usage) Object.assign(r, uso(p));
  }
  return r;
}

/**
 * Qualquer servidor com a API de chat da OpenAI (LM Studio, Ollama, llama.cpp, vLLM, Jan, LocalAI…).
 * O modelo precisa ter visão.
 */
export function criarProvedorLocal(op: OpcoesLocal): ProvedorIA {
  const base = op.url.replace(/\/+$/, "");
  const buscar = op.fetch ?? fetch;
  const esquema = z.toJSONSchema(ExtracaoSchema);

  async function chamar(corpo: unknown): Promise<Response> {
    try {
      return await buscar(`${base}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", ...(op.chave ? { authorization: `Bearer ${op.chave}` } : {}) },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(600_000), // modelos locais podem levar minutos por página
      });
    } catch (e) {
      if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) {
        throw new ErroExtracao("conexao", "A IA local demorou mais de 10 minutos e a leitura foi cancelada. Tente uma foto menor ou um modelo mais rápido.");
      }
      throw new ErroExtracao("conexao",
        `Não foi possível falar com a IA local em ${base}. O LM Studio/Ollama está aberto, com o servidor ligado e o modelo carregado?`);
    }
  }

  return {
    nome: "local",
    modelo: op.modelo,
    paraleloPadrao: 1,
    async gerar({ sistema, instrucao, paginas }) {
      const uso: Uso = { entrada: 0, saida: 0 };
      let formato: Record<string, unknown> = { type: "json_schema", json_schema: { name: "extracao", strict: true, schema: esquema } };
      let extra = "";
      let invalidas = 0;
      for (;;) {
        const resp = await chamar({
          model: op.modelo,
          temperature: 0,
          max_tokens: 8192,
          // com stream os cabeçalhos chegam na hora: sem isso o fetch do Node desiste após 300 s
          stream: true,
          stream_options: { include_usage: true },
          response_format: formato,
          messages: [
            { role: "system", content: sistema },
            { role: "user", content: [
              ...paginas.map((p) => ({ type: "image_url", image_url: { url: `data:${p.tipo};base64,${p.base64}` } })),
              { type: "text", text: instrucao + extra },
            ] },
          ],
        });
        if (resp.status === 400 && formato.type === "json_schema") {
          // Servidor sem suporte a JSON Schema: pede JSON simples e descreve o esquema no texto.
          formato = { type: "json_object" };
          extra = `\n\nResponda somente com um JSON válido que siga este JSON Schema:\n${JSON.stringify(esquema)}`;
          continue;
        }
        if (!resp.ok) {
          throw new ErroExtracao("conexao", `A IA local respondeu com erro ${resp.status}: ${(await resp.text()).slice(0, 200)}`);
        }
        const dados = await lerResposta(resp);
        uso.entrada += dados.entrada;
        uso.saida += dados.saida;
        if (dados.fim === "length") return { bruto: null, parada: "limite_tokens", uso };
        const bruto = lerJson(dados.conteudo);
        if (bruto !== null && ExtracaoSchema.safeParse(bruto).success) return { bruto, parada: "ok", uso };
        if (++invalidas >= 2) return { bruto: null, parada: "ok", uso };
      }
    },
  };
}
