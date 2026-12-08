// @vitest-environment node
import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { importarLivros, type RepositorioImportacao, type ReceitaParaGravar } from "@/lib/importacao/nucleo";
import { formatarRelatorio } from "@/lib/importacao/relatorio";
import { EXTRACAO_SIMULADA } from "@/lib/ia/simulada";
import type { ReceitaBruta } from "@/lib/ia/esquema";
import type { PedidoProvedor, ProvedorIA, RespostaProvedor } from "@/lib/ia/tipos";

type Registro = { id: number; hash: string; status: "processando" | "concluida" | "erro"; receitas: ReceitaParaGravar[]; erro?: string; custo?: number };

function repoMemoria(inicial: { bloqueados?: string[] } = {}) {
  const importacoes: Registro[] = [];
  const scans = new Map<string, Buffer>();
  const lotes: string[] = [];
  const repo: RepositorioImportacao = {
    livrosBloqueados: async () => new Set(inicial.bloqueados ?? []),
    hashesConcluidos: async () => new Set(importacoes.filter((i) => i.status === "concluida").map((i) => i.hash)),
    criarLote: async (livro) => lotes.push(livro),
    iniciar: async (_lote, _arquivo, _pagina, hash) => importacoes.push({ id: importacoes.length + 1, hash, status: "processando", receitas: [] }),
    salvarScan: async (caminho, bytes) => void scans.set(caminho, bytes),
    concluir: async (id, receitas, _uso, custo) => {
      const i = importacoes[id - 1];
      i.custo = custo;
      i.status = "concluida";
      i.receitas = receitas;
      return receitas.length;
    },
    falhar: async (id, erro, _uso, custo) => {
      const i = importacoes[id - 1];
      i.custo = custo;
      i.status = "erro";
      i.erro = erro;
    },
    paises: async () => new Set(["BR"]),
    ingredientes: async () => [{ id: 1, nome: "fubá", sinonimos: [] }, { id: 2, nome: "ovo", sinonimos: [] }],
  };
  return { repo, importacoes, scans, lotes };
}

/** Imagens de cor única: cada uma vira uma página com hash próprio. */
const cores: Record<string, [number, number, number]> = { "p1.jpg": [200, 0, 0], "p2.jpg": [0, 200, 0], "p3.jpg": [0, 0, 200], "p10.jpg": [90, 90, 0] };
async function imagem(nome: string) {
  const [r, g, b] = cores[nome] ?? [10, 10, 10];
  return sharp({ create: { width: 400, height: 300, channels: 3, background: { r, g, b } } }).jpeg().toBuffer();
}

function arquivos(mapa: Record<string, string[]>) {
  const lista = Object.entries(mapa).flatMap(([livro, nomes]) => nomes.map((arquivo) => ({ livro, arquivo })));
  return {
    listar: async () => lista,
    lerArquivo: async (caminho: string) => imagem(caminho.split(/[\\/]/).pop()!),
  };
}

const receita = (titulo: string, extra: Partial<ReceitaBruta> = {}): ReceitaBruta => ({
  ...structuredClone(EXTRACAO_SIMULADA.receitas[0]),
  titulo,
  foto: null,
  ...extra,
});

/** Provedor falso: responde por página (a primeira imagem do pedido) e conta chamadas simultâneas. */
function provedorFalso(respostas: (pedido: PedidoProvedor, indice: number) => ReceitaBruta[] | Error, nome: ProvedorIA["nome"] = "anthropic") {
  const estado = { chamadas: [] as PedidoProvedor[], emCurso: 0, maximo: 0 };
  const provedor: ProvedorIA = {
    nome,
    modelo: nome === "anthropic" ? "claude-opus-5-5" : "modelo-x",
    paraleloPadrao: nome === "anthropic" ? 3 : 1,
    gerar: async (pedido): Promise<RespostaProvedor> => {
      estado.chamadas.push(pedido);
      estado.emCurso++;
      estado.maximo = Math.max(estado.maximo, estado.emCurso);
      await new Promise((r) => setTimeout(r, 15));
      estado.emCurso--;
      const r = respostas(pedido, estado.chamadas.length - 1);
      if (r instanceof Error) throw r;
      return { bruto: { receitas: r }, parada: "ok", uso: { entrada: 1000, saida: 200 } };
    },
  };
  return { provedor, estado };
}

const opcoes = { raiz: "receitas-escaneadas", simular: false };
const silencio = () => {};

describe("importarLivros", () => {
  it("grava uma receita por página, com fonte, scan e ingredientes ligados", async () => {
    const { repo, importacoes, scans, lotes } = repoMemoria();
    const { provedor } = provedorFalso((p) => [receita(`R ${p.paginas.length}`, { foto: { x: 0.1, y: 0.1, largura: 0.5, altura: 0.5 } })]);
    const rel = await importarLivros({ ...opcoes, paralelo: 2 }, { repo, provedor, log: silencio, ...arquivos({ "Livro da Vó": ["p2.jpg", "p1.jpg"] }) });
    expect(rel).toMatchObject({ arquivos: 2, paginas: 2, concluidas: 2, puladas: 0, receitas: 2, erros: [] });
    expect(lotes).toEqual(["Livro da Vó"]);
    const gravadas = importacoes.flatMap((i) => i.receitas);
    expect(gravadas.map((r) => r.fonte).sort()).toEqual(["Livro da Vó, p. 1", "Livro da Vó, p. 2"]);
    const r = gravadas[0];
    expect(r.imagem_original).toMatch(/^scans\/livro-da-vo\/[0-9a-f]{64}\.jpg$/);
    expect(r.imagem_sugerida).toMatch(/^scans\/recortes\/[0-9a-f]{64}-1\.jpg$/);
    expect(scans.has(r.imagem_original!)).toBe(true);
    expect(scans.has(r.imagem_sugerida!)).toBe(true);
    expect(r.ingredientes.map((i) => ("ingrediente_id" in i ? i.ingrediente_id : i.nome_sugerido))).toEqual([1, "açúcar", 2, "erva-doce selvagem"]);
    expect(r.ingredientes[0]).toMatchObject({ texto_original: "2 xícaras de fubá", quantidade: 2, unidade: "xícaras" });
  });

  it("o hash vem dos bytes do arquivo de origem (+ número da página), não do JPEG reencodado", async () => {
    const { repo, importacoes } = repoMemoria();
    const { provedor } = provedorFalso(() => [receita("A")]);
    await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg"] }) });
    const sha = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
    expect(importacoes[0].hash).toBe(sha(`${sha(await imagem("p1.jpg"))}:1`));
  });

  it("pula páginas já concluídas e livros bloqueados", async () => {
    const { repo } = repoMemoria({ bloqueados: ["Proibido"] });
    const { provedor, estado } = provedorFalso(() => [receita("A")]);
    const deps = { repo, provedor, log: silencio, ...arquivos({ Livro: ["p1.jpg", "p2.jpg"], Proibido: ["p3.jpg"] }) };
    await importarLivros({ ...opcoes, paralelo: 3 }, deps);
    expect(estado.chamadas).toHaveLength(2);
    const rel = await importarLivros({ ...opcoes, paralelo: 3 }, deps);
    expect(estado.chamadas).toHaveLength(2);
    expect(rel).toMatchObject({ paginas: 2, puladas: 2, concluidas: 0, bloqueados: 1 });
  });

  it("filtra pelo livro pedido", async () => {
    const { repo } = repoMemoria();
    const { provedor, estado } = provedorFalso(() => [receita("A")]);
    const rel = await importarLivros({ ...opcoes, livro: "B", paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ A: ["p1.jpg"], B: ["p2.jpg"] }) });
    expect(estado.chamadas).toHaveLength(1);
    expect(rel.concluidas).toBe(1);
  });

  it("--simular não chama a IA nem grava, e estima o custo", async () => {
    const { repo, importacoes, scans } = repoMemoria();
    const { provedor, estado } = provedorFalso(() => [receita("A")]);
    const rel = await importarLivros({ ...opcoes, simular: true, paralelo: 2 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg"] }) });
    expect(estado.chamadas).toHaveLength(0);
    expect(importacoes).toHaveLength(0);
    expect(scans.size).toBe(0);
    // 400×300 → 160 tokens por imagem; + 1800 de prompt; 2500 de saída por página.
    expect(rel.tokens).toEqual({ entrada: 2 * (1800 + 160), saida: 5000 });
    expect(rel.custoUsd).toBeCloseTo((3920 * 4 + 5000 * 20) / 1e6, 8);
    expect(rel.simulado).toBe(true);
    const local = provedorFalso(() => [receita("A")], "local").provedor;
    const relLocal = await importarLivros({ ...opcoes, simular: true, paralelo: 1 }, { repo, provedor: local, log: silencio, ...arquivos({ L: ["p1.jpg"] }) });
    expect(relLocal.custoUsd).toBe(0);
  });

  it("um erro numa página não impede as outras e fica no relatório", async () => {
    const { repo, importacoes } = repoMemoria();
    let primeira = true;
    const { provedor } = provedorFalso(() => {
      if (primeira) { primeira = false; return new Error("falhou a conexão"); }
      return [receita("A")];
    });
    const rel = await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg", "p3.jpg"] }) });
    expect(rel.concluidas).toBe(2);
    expect(rel.erros).toHaveLength(1);
    expect(rel.erros[0].arquivo).toContain("p1.jpg");
    expect(importacoes.filter((i) => i.status === "erro")).toHaveLength(1);

    const { provedor: outro, estado } = provedorFalso(() => [receita("B")]);
    const rel2 = await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor: outro, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg", "p3.jpg"] }) });
    expect(estado.chamadas).toHaveLength(1);
    expect(rel2).toMatchObject({ puladas: 2, concluidas: 1, erros: [] });
  });

  it("junta a receita que continua na página seguinte numa só", async () => {
    const { repo, importacoes } = repoMemoria();
    const { provedor, estado } = provedorFalso((p) => {
      if (p.paginas.length === 2) return [receita("Pudim completo")];
      return estado.chamadas.length === 1 ? [receita("Torta"), receita("Pudim (início)", { continua_na_proxima_pagina: true })] : [receita("Sopa")];
    });
    await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg"] }) });
    const titulos = importacoes.flatMap((i) => i.receitas.map((r) => r.titulo)).sort();
    expect(titulos).toEqual(["Pudim completo", "Sopa", "Torta"]);
    const cont = estado.chamadas.find((c) => c.paginas.length === 2)!;
    expect(cont.instrucao).toContain("primeira imagem");
  });

  it("sem página seguinte, grava a receita incompleta com passos incertos", async () => {
    const { repo, importacoes } = repoMemoria();
    const { provedor } = provedorFalso(() => [receita("Pudim (início)", { continua_na_proxima_pagina: true, campos_incertos: [] })]);
    await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg"] }) });
    expect(importacoes[0].receitas[0].campos_incertos).toContain("passos");
  });

  it("ordena as páginas pelo nome com números (p2 antes de p10)", async () => {
    const { repo, importacoes } = repoMemoria();
    const { provedor } = provedorFalso(() => [receita("A")]);
    await importarLivros({ ...opcoes, paralelo: 1 }, { repo, provedor, log: silencio, ...arquivos({ L: ["p10.jpg", "p2.jpg"] }) });
    expect(importacoes.flatMap((i) => i.receitas.map((r) => r.fonte))).toEqual(["L, p. 1", "L, p. 2"]);
  });

  it("nunca passa de `paralelo` extrações ao mesmo tempo; sem o valor, usa o padrão do provedor", async () => {
    const lista = { L: ["p1.jpg", "p2.jpg", "p3.jpg", "p10.jpg"] };
    const a = provedorFalso(() => [receita("A")]);
    await importarLivros({ ...opcoes, paralelo: 2 }, { repo: repoMemoria().repo, provedor: a.provedor, log: silencio, ...arquivos(lista) });
    expect(a.estado.maximo).toBe(2);
    const b = provedorFalso(() => [receita("A")], "local");
    await importarLivros(opcoes, { repo: repoMemoria().repo, provedor: b.provedor, log: silencio, ...arquivos(lista) });
    expect(b.estado.maximo).toBe(1);
    const c = provedorFalso(() => [receita("A")]);
    await importarLivros(opcoes, { repo: repoMemoria().repo, provedor: c.provedor, log: silencio, ...arquivos(lista) });
    expect(c.estado.maximo).toBe(3);
  });

  it("soma tokens e custo, e o relatório diz qual IA foi usada", async () => {
    const { provedor } = provedorFalso(() => [receita("A")]);
    const mem = repoMemoria();
    const rel = await importarLivros({ ...opcoes, paralelo: 2 }, { repo: mem.repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg"] }) });
    expect(rel.tokens).toEqual({ entrada: 2000, saida: 400 });
    expect(mem.importacoes.map((i) => i.custo)).toEqual([(1000 * 4 + 200 * 20) / 1e6, (1000 * 4 + 200 * 20) / 1e6]);
    expect(rel.custoUsd).toBeCloseTo((2000 * 4 + 400 * 20) / 1e6, 8);
    const texto = formatarRelatorio(rel);
    expect(texto).toContain("Claude (claude-opus-5-5)");
    expect(texto).toContain("2 páginas");
    expect(texto).toContain("2 concluídas");
  });

  it("interrompido (Ctrl+C): não começa páginas novas e devolve o relatório parcial", async () => {
    const controle = new AbortController();
    const { provedor, estado } = provedorFalso(() => {
      controle.abort();
      return [receita("A")];
    });
    const rel = await importarLivros({ ...opcoes, paralelo: 1, sinal: controle.signal }, { repo: repoMemoria().repo, provedor, log: silencio, ...arquivos({ L: ["p1.jpg", "p2.jpg", "p3.jpg"] }) });
    expect(estado.chamadas).toHaveLength(1);
    expect(rel).toMatchObject({ concluidas: 1, interrompido: true });
  });
});
