// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { criarProvedorAnthropic } from "@/lib/ia/provedor-anthropic";
import { ErroExtracao, extrairReceitas } from "@/lib/ia/extrair";
import { descreverProvedorIA, obterProvedorIA } from "@/lib/ia/cliente";
import { EXTRACAO_SIMULADA } from "@/lib/ia/simulada";
import type { ProvedorIA, RespostaProvedor } from "@/lib/ia/tipos";

const PAGINA = { tipo: "image/jpeg" as const, base64: "QUJD" };
const PAISES = new Set(["BR"]);

/** Como o SDK real: create devolve o texto cru e o stop_reason (nada é interpretado antes). */
function sdkFalso(resposta: { texto: string; stop_reason: string | null }) {
  const create = vi.fn(async (params: Record<string, unknown>) => ({
    params, stop_reason: resposta.stop_reason, content: [{ type: "text", text: resposta.texto }], usage: { input_tokens: 1200, output_tokens: 300 },
  }));
  return { cliente: { beta: { messages: { create } } } as never, create };
}

function provedorFalso(r: Partial<RespostaProvedor>) {
  const gerar = vi.fn(async () => ({ bruto: null, parada: "ok" as const, uso: { entrada: 10, saida: 5 }, ...r }));
  const p: ProvedorIA = { nome: "anthropic", modelo: "teste", paraleloPadrao: 1, gerar };
  return { p, gerar };
}

describe("provedor Anthropic", () => {
  it("monta a requisição com modelo, fallbacks, esforço, formato e uma imagem por página", async () => {
    const { cliente, create } = sdkFalso({ texto: JSON.stringify(EXTRACAO_SIMULADA), stop_reason: "end_turn" });
    const r = await criarProvedorAnthropic(cliente).gerar({ sistema: "S", instrucao: "I", paginas: [PAGINA, PAGINA] });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- forma livre da requisição do SDK
    const req = create.mock.calls[0][0] as Record<string, any>;
    expect(req.model).toBe("claude-opus-5-5");
    expect(req.max_tokens).toBe(16000);
    expect(req.fallbacks).toBe("default");
    expect(req.betas).toEqual(["server-side-fallback-2026-07-01"]);
    expect(req.output_config.effort).toBe("medium");
    expect(req.output_config.format).toBeTruthy();
    expect(req.system).toBe("S");
    const conteudo = req.messages[0].content;
    expect(conteudo.filter((c: { type: string }) => c.type === "image")).toHaveLength(2);
    expect(conteudo[0].source).toEqual({ type: "base64", media_type: "image/jpeg", data: "QUJD" });
    expect(conteudo.at(-1)).toEqual({ type: "text", text: "I" });
    expect(r).toEqual({ bruto: EXTRACAO_SIMULADA, parada: "ok", uso: { entrada: 1200, saida: 300 } });
  });

  it("recusa e limite de tokens viram paradas", async () => {
    const recusa = await criarProvedorAnthropic(sdkFalso({ texto: "Não posso ajudar com isso.", stop_reason: "refusal" }).cliente)
      .gerar({ sistema: "S", instrucao: "I", paginas: [PAGINA] });
    const limite = await criarProvedorAnthropic(sdkFalso({ texto: "{\"receitas\": [{\"titulo\": \"Bolo", stop_reason: "max_tokens" }).cliente)
      .gerar({ sistema: "S", instrucao: "I", paginas: [PAGINA] });
    expect(recusa.parada).toBe("recusa");
    expect(limite.parada).toBe("limite_tokens");
    expect(limite.uso).toEqual({ entrada: 1200, saida: 300 });
  });

  it("JSON inválido com fim normal vira bruto nulo (o extrator acusa formato), sem exceção do SDK", async () => {
    const r = await criarProvedorAnthropic(sdkFalso({ texto: "isto não é json", stop_reason: "end_turn" }).cliente)
      .gerar({ sistema: "S", instrucao: "I", paginas: [PAGINA] });
    expect(r).toMatchObject({ bruto: null, parada: "ok" });
    const p = criarProvedorAnthropic(sdkFalso({ texto: "isto não é json", stop_reason: "end_turn" }).cliente);
    await expect(extrairReceitas(p, [PAGINA], { paises: PAISES, modo: "pagina" })).rejects.toMatchObject({ codigo: "formato" });
  });
});

describe("extrairReceitas", () => {
  it("devolve extração normalizada e uso", async () => {
    const { p } = provedorFalso({ bruto: EXTRACAO_SIMULADA });
    const r = await extrairReceitas(p, [PAGINA], { paises: PAISES, modo: "pagina" });
    expect(r.extracao.receitas[0].titulo).toBe(EXTRACAO_SIMULADA.receitas[0].titulo);
    expect(r.uso).toEqual({ entrada: 10, saida: 5 });
  });

  it("modo continuação pede só a receita que começa na primeira imagem", async () => {
    const { p, gerar } = provedorFalso({ bruto: EXTRACAO_SIMULADA });
    await extrairReceitas(p, [PAGINA, PAGINA], { paises: PAISES, modo: "continuacao" });
    expect((gerar.mock.calls[0] as unknown as [{ instrucao: string }])[0].instrucao).toContain("apenas a receita que começa na primeira imagem");
  });

  it("modo página pede para omitir o trecho que vem da página anterior", async () => {
    const { p, gerar } = provedorFalso({ bruto: EXTRACAO_SIMULADA });
    await extrairReceitas(p, [PAGINA], { paises: PAISES, modo: "pagina" });
    expect((gerar.mock.calls[0] as unknown as [{ instrucao: string }])[0].instrucao).toContain("começou na página anterior");
  });

  it.each([
    [{ parada: "recusa" as const }, "recusa"],
    [{ parada: "limite_tokens" as const }, "limite_tokens"],
    [{ bruto: null }, "formato"],
    [{ bruto: { receitas: [{ titulo: 1 }] } }, "formato"],
  ])("resposta %j → ErroExtracao(%s)", async (resp, codigo) => {
    const { p } = provedorFalso(resp);
    const erro = await extrairReceitas(p, [PAGINA], { paises: PAISES, modo: "pagina" }).catch((e) => e);
    expect(erro).toBeInstanceOf(ErroExtracao);
    expect(erro.codigo).toBe(codigo);
  });
});

describe("obterProvedorIA", () => {
  it("simulado só fora de produção", () => {
    expect(obterProvedorIA({ IA_SIMULADA: "1", NODE_ENV: "development" })?.nome).toBe("simulado");
    expect(obterProvedorIA({ IA_SIMULADA: "1", NODE_ENV: "production" })).toBeNull();
  });

  it("Anthropic exige chave", () => {
    expect(obterProvedorIA({})).toBeNull();
    const p = obterProvedorIA({ ANTHROPIC_API_KEY: "sk-teste" });
    expect(p?.nome).toBe("anthropic");
    expect(p?.modelo).toBe("claude-opus-5-5");
    expect(p?.paraleloPadrao).toBe(3);
  });

  it("local exige o modelo e usa o LM Studio por padrão", () => {
    expect(obterProvedorIA({ IA_PROVEDOR: "local" })).toBeNull();
    const p = obterProvedorIA({ IA_PROVEDOR: "local", IA_LOCAL_MODELO: "gemma-4-12b-it" });
    expect(p?.nome).toBe("local");
    expect(p?.paraleloPadrao).toBe(1);
    expect(descreverProvedorIA({ IA_PROVEDOR: "local", IA_LOCAL_MODELO: "gemma-4-12b-it" }))
      .toBe("IA local: gemma-4-12b-it em http://localhost:1234/v1");
    expect(descreverProvedorIA({ ANTHROPIC_API_KEY: "x" })).toBe("Claude (claude-opus-5-5)");
    expect(descreverProvedorIA({})).toBe("Nenhuma IA configurada");
  });
});
