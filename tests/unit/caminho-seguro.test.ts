import { describe, it, expect } from "vitest";
import { caminhoSeguro } from "@/lib/caminho-seguro";

describe("caminhoSeguro", () => {
  it("mantém caminhos internos com busca", () => {
    expect(caminhoSeguro("/perfil?aba=senha")).toBe("/perfil?aba=senha");
  });
  it.each(["//evil.com", "/\\evil.com", "/\t/evil.com", "/\n/evil.com", "/%5C/evil.com", "https://evil.com", "evil", "/\r\n/evil.com"])(
    "recusa %j",
    (v) => {
      const r = caminhoSeguro(v);
      expect(new URL(r, "http://app.local").origin).toBe("http://app.local");
      expect(r).toBe("/");
    },
  );
});
