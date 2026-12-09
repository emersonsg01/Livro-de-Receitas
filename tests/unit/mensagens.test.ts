import { describe, expect, it } from "vitest";
import { mensagemPainel } from "@/lib/moderacao/mensagens";

describe("mensagemPainel", () => {
  it("traduz códigos conhecidos", () => {
    expect(mensagemPainel({ ok: "aprovada" })).toEqual({ ok: "Receita aprovada.", erro: undefined });
    expect(mensagemPainel({ ok: "lote", n: "1" }).ok).toBe("1 receita aprovada.");
  });
  it.each(["__proto__", "constructor", "toString", "hasOwnProperty"])("ignora %s em vez de devolver algo que não é texto", (c) => {
    expect(mensagemPainel({ ok: c, erro: c })).toEqual({ ok: undefined, erro: undefined });
  });
});
