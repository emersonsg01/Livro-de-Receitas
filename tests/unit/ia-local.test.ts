// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { criarProvedorLocal } from "@/lib/ia/provedor-local";
import { ErroExtracao } from "@/lib/ia/extrair";
import { EXTRACAO_SIMULADA } from "@/lib/ia/simulada";

const REQ = { sistema: "S", instrucao: "I", paginas: [{ tipo: "image/jpeg" as const, base64: "QUJD" }] };

function resposta(conteudo: string, finish = "stop", status = 200) {
  return new Response(JSON.stringify({
    choices: [{ message: { content: conteudo }, finish_reason: finish }],
    usage: { prompt_tokens: 900, completion_tokens: 200 },
  }), { status });
}

function fetchFalso(...respostas: (Response | Error)[]) {
  const f = vi.fn(async (...args: [string, RequestInit]) => {
    void args;
    const r = respostas.shift();
    if (!r) throw new Error("chamada a mais");
    if (r instanceof Error) throw r;
    return r;
  });
  return f;
}
const corpo = (f: ReturnType<typeof fetchFalso>, i: number) => JSON.parse(String(f.mock.calls[i][1].body));

describe("provedor local (OpenAI-compatível)", () => {
  it("faz POST em /chat/completions com modelo, imagens em data URL e JSON Schema", async () => {
    const f = fetchFalso(resposta(JSON.stringify(EXTRACAO_SIMULADA)));
    const p = criarProvedorLocal({ url: "http://localhost:1234/v1/", modelo: "gemma-4-12b-it", fetch: f as never });
    const r = await p.gerar(REQ);
    expect(f.mock.calls[0][0]).toBe("http://localhost:1234/v1/chat/completions");
    const c = corpo(f, 0);
    expect(c.model).toBe("gemma-4-12b-it");
    expect(c.temperature).toBe(0);
    expect(c.messages[0]).toEqual({ role: "system", content: "S" });
    expect(c.messages[1].content[0]).toEqual({ type: "image_url", image_url: { url: "data:image/jpeg;base64,QUJD" } });
    expect(c.response_format.type).toBe("json_schema");
    expect(c.response_format.json_schema.schema.properties.receitas).toBeTruthy();
    expect((f.mock.calls[0][1].headers as Record<string, string>).authorization).toBeUndefined();
    expect(r).toEqual({ bruto: EXTRACAO_SIMULADA, parada: "ok", uso: { entrada: 900, saida: 200 } });
  });

  it("envia a chave como Bearer quando existe", async () => {
    const f = fetchFalso(resposta(JSON.stringify(EXTRACAO_SIMULADA)));
    await criarProvedorLocal({ url: "http://x/v1", modelo: "m", chave: "segredo", fetch: f as never }).gerar(REQ);
    expect((f.mock.calls[0][1].headers as Record<string, string>).authorization).toBe("Bearer segredo");
  });

  it("servidor que recusa json_schema (400) recebe json_object com o esquema no texto", async () => {
    const f = fetchFalso(new Response("response_format not supported", { status: 400 }), resposta(JSON.stringify(EXTRACAO_SIMULADA)));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(corpo(f, 1).response_format).toEqual({ type: "json_object" });
    expect(corpo(f, 1).messages[1].content.at(-1).text).toContain("\"receitas\"");
    expect(r.bruto).toEqual(EXTRACAO_SIMULADA);
  });

  it("aceita JSON dentro de bloco de código", async () => {
    const f = fetchFalso(resposta("Aqui está:\n```json\n" + JSON.stringify(EXTRACAO_SIMULADA) + "\n```"));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(r.bruto).toEqual(EXTRACAO_SIMULADA);
  });

  it("resposta que não é JSON: tenta mais uma vez e depois devolve bruto null", async () => {
    const f = fetchFalso(resposta("não sei ler isso"), resposta("{ quebrado"));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(f).toHaveBeenCalledTimes(2);
    expect(r.bruto).toBeNull();
    expect(r.uso).toEqual({ entrada: 1800, saida: 400 });
  });

  it("finish_reason length → limite_tokens", async () => {
    const f = fetchFalso(resposta("{\"receitas\": [", "length"));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(r.parada).toBe("limite_tokens");
  });

  it("servidor fora do ar → ErroExtracao conexao com a URL", async () => {
    const f = fetchFalso(new TypeError("fetch failed: ECONNREFUSED"));
    const erro = await criarProvedorLocal({ url: "http://localhost:1234/v1", modelo: "m", fetch: f as never }).gerar(REQ).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroExtracao);
    expect(erro.codigo).toBe("conexao");
    expect(erro.message).toContain("http://localhost:1234/v1");
  });

  it("erro HTTP do servidor (500) → ErroExtracao conexao", async () => {
    const f = fetchFalso(new Response("model not loaded", { status: 500 }));
    const erro = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ).catch((e) => e);
    expect(erro.codigo).toBe("conexao");
    expect(erro.message).toContain("500");
  });
});

// Sem streaming, o fetch do Node desiste se os cabeçalhos não chegam em 300 s — e um modelo
// local lento leva mais que isso numa página. Com stream, os cabeçalhos chegam na hora.
function sse(...eventos: unknown[]) {
  const texto = eventos.map((e) => `data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`).join("");
  return new Response(texto, { headers: { "content-type": "text/event-stream" } });
}

describe("provedor local com streaming", () => {
  it("pede stream com uso no fim", async () => {
    const f = fetchFalso(resposta(JSON.stringify(EXTRACAO_SIMULADA)));
    await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(corpo(f, 0).stream).toBe(true);
    expect(corpo(f, 0).stream_options).toEqual({ include_usage: true });
  });

  it("junta os pedaços do stream, lê o finish_reason e o uso", async () => {
    const json = JSON.stringify(EXTRACAO_SIMULADA);
    const meio = Math.floor(json.length / 2);
    const f = fetchFalso(sse(
      { choices: [{ delta: { role: "assistant" } }] },
      { choices: [{ delta: { content: json.slice(0, meio) } }] },
      { choices: [{ delta: { content: json.slice(meio) }, finish_reason: "stop" }] },
      { choices: [], usage: { prompt_tokens: 50, completion_tokens: 7 } },
      "[DONE]",
    ));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(r).toEqual({ bruto: EXTRACAO_SIMULADA, parada: "ok", uso: { entrada: 50, saida: 7 } });
  });

  it("stream cortado por limite de tokens vira limite_tokens", async () => {
    const f = fetchFalso(sse({ choices: [{ delta: { content: "{\"receitas\": [" }, finish_reason: "length" }] }, "[DONE]"));
    const r = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ);
    expect(r.parada).toBe("limite_tokens");
  });

  it("tempo esgotado diz que demorou, não que o servidor está desligado", async () => {
    const f = fetchFalso(Object.assign(new Error("timeout"), { name: "TimeoutError" }));
    const e = await criarProvedorLocal({ url: "http://x/v1", modelo: "m", fetch: f as never }).gerar(REQ).catch((x) => x);
    expect(e).toBeInstanceOf(ErroExtracao);
    expect(e.message).toMatch(/demorou/i);
    expect(e.message).not.toMatch(/está aberto/);
  });
});
