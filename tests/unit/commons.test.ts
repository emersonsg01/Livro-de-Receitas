import { describe, expect, it } from "vitest";
import { creditoDoCommons, licencaLivre } from "@/lib/imagens/commons";

const meta = (m: Record<string, string>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { value: v }]));

describe("licencaLivre", () => {
  it.each(["CC0", "Public domain", "CC BY 2.0", "CC BY-SA 4.0", "cc-by-sa-3.0"])("aceita %s", (l) => expect(licencaLivre(l)).toBe(true));
  it.each(["CC BY-NC 2.0", "CC BY-ND 4.0", "CC BY-NC-SA 3.0", "Fair use", "All rights reserved", ""])("recusa %s", (l) => expect(licencaLivre(l)).toBe(false));
});

describe("creditoDoCommons", () => {
  it("monta autor sem HTML, licença, link da licença e link da página do arquivo", () => {
    const c = creditoDoCommons("File:Pudim de leite (3544235183).jpg", meta({
      Artist: '<a href="//www.flickr.com/people/x">Maria   Silva</a> from São Paulo',
      LicenseShortName: "CC BY-SA 2.0", LicenseUrl: "https://creativecommons.org/licenses/by-sa/2.0",
    }));
    expect(c).toEqual({
      autor: "Maria Silva from São Paulo", licenca: "CC BY-SA 2.0",
      licenca_url: "https://creativecommons.org/licenses/by-sa/2.0",
      fonte_url: "https://commons.wikimedia.org/wiki/File:Pudim_de_leite_(3544235183).jpg",
    });
  });

  it("domínio público sem autor nem link de licença", () => {
    expect(creditoDoCommons("File:A.jpg", meta({ LicenseShortName: "Public domain" }))).toEqual({
      autor: "Autor desconhecido", licenca: "Public domain", licenca_url: null, fonte_url: "https://commons.wikimedia.org/wiki/File:A.jpg",
    });
  });

  it("licença não livre: null", () => {
    expect(creditoDoCommons("File:A.jpg", meta({ Artist: "X", LicenseShortName: "CC BY-NC 2.0" }))).toBeNull();
  });

  it("link de licença que não é http(s) é descartado", () => {
    expect(creditoDoCommons("File:A.jpg", meta({ Artist: "X", LicenseShortName: "CC BY 4.0", LicenseUrl: "javascript:alert(1)" }))?.licenca_url).toBeNull();
  });
});

describe("lerCredito", () => {
  it("aceita o formato gravado e recusa o resto", async () => {
    const { lerCredito } = await import("@/lib/imagens/commons");
    const ok = { autor: "A", licenca: "CC0", licenca_url: null, fonte_url: "https://commons.wikimedia.org/wiki/File:A.jpg" };
    expect(lerCredito(ok)).toEqual(ok);
    expect(lerCredito(null)).toBeNull();
    expect(lerCredito({ autor: "A" })).toBeNull();
    expect(lerCredito({ ...ok, fonte_url: "javascript:alert(1)" })).toBeNull();
    expect(lerCredito({ ...ok, licenca_url: "javascript:x" })).toEqual({ ...ok, licenca_url: null });
  });
});
