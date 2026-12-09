import { describe, expect, it } from "vitest";
import { aplicarFotosCommons, type DepsFotos } from "@/lib/imagens/fotos-commons";

function deps(receitas: Record<string, { id: number; imagem: string | null }>, licenca = "CC BY-SA 4.0") {
  const gravados: { id: number; imagem: string; autor: string }[] = [];
  const enviados: string[] = [];
  const d: DepsFotos = {
    receita: async (slug) => receitas[slug] ?? null,
    info: async (arquivo) => ({ url: `https://upload.test/${arquivo}`, meta: { Artist: { value: "Ana" }, LicenseShortName: { value: licenca } } }),
    baixar: async () => Buffer.from("jpg"),
    preparar: async (b) => b,
    enviar: async (chave) => { enviados.push(chave); return `https://cdn.test/fotos/${chave}`; },
    gravar: async (id, imagem, credito) => void gravados.push({ id, imagem, autor: credito.autor }),
    log: () => {},
  };
  return { d, gravados, enviados };
}

describe("aplicarFotosCommons", () => {
  it("aplica nas receitas sem foto, pula as que já têm e as que não existem", async () => {
    const { d, gravados, enviados } = deps({ a: { id: 1, imagem: null }, b: { id: 2, imagem: "https://ja-tem.jpg" } });
    const r = await aplicarFotosCommons([{ slug: "a", arquivo: "File:A.jpg" }, { slug: "b", arquivo: "File:B.jpg" }, { slug: "c", arquivo: "File:C.jpg" }], d, { forcar: false });
    expect(r).toEqual({ aplicadas: ["a"], puladas: ["b"], ausentes: ["c"], recusadas: [], erros: [] });
    expect(enviados).toEqual(["1/commons.jpg"]);
    expect(gravados).toEqual([{ id: 1, imagem: "https://cdn.test/fotos/1/commons.jpg", autor: "Ana" }]);
  });

  it("com forcar, troca também as que já têm foto", async () => {
    const { d } = deps({ b: { id: 2, imagem: "https://ja-tem.jpg" } });
    expect((await aplicarFotosCommons([{ slug: "b", arquivo: "File:B.jpg" }], d, { forcar: true })).aplicadas).toEqual(["b"]);
  });

  it("recusa licença não livre sem baixar nada", async () => {
    const { d, enviados } = deps({ a: { id: 1, imagem: null } }, "CC BY-NC 2.0");
    expect((await aplicarFotosCommons([{ slug: "a", arquivo: "File:A.jpg" }], d, { forcar: false })).recusadas).toEqual(["a"]);
    expect(enviados).toEqual([]);
  });

  it("erro numa foto não para as outras", async () => {
    const { d } = deps({ a: { id: 1, imagem: null }, b: { id: 2, imagem: null } });
    const baixar = d.baixar;
    d.baixar = async (url) => { if (url.includes("A.jpg")) throw new Error("rede"); return baixar(url); };
    const r = await aplicarFotosCommons([{ slug: "a", arquivo: "File:A.jpg" }, { slug: "b", arquivo: "File:B.jpg" }], d, { forcar: false });
    expect(r.aplicadas).toEqual(["b"]);
    expect(r.erros).toEqual([{ slug: "a", erro: "rede" }]);
  });
});
