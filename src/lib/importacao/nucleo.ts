import { createHash } from "node:crypto";
import { extname } from "node:path";
import { lerPaginas, type PaginaArquivo } from "@/lib/ia/arquivos";
import { custoUsd, ESTIMATIVA_PROMPT, ESTIMATIVA_SAIDA_POR_PAGINA, estimarTokensImagem } from "@/lib/ia/custo";
import type { ReceitaExtraida } from "@/lib/ia/esquema";
import { extrairReceitas } from "@/lib/ia/extrair";
import { casarIngredientes, type Canonico, type Casamento } from "@/lib/ia/ingredientes";
import { recortarFoto } from "@/lib/ia/recorte";
import type { ProvedorIA, Uso } from "@/lib/ia/tipos";

/** Receita no formato que public.gravar_importacao (e aplicar_conteudo) espera. */
export type ReceitaParaGravar = {
  titulo: string;
  nome_original: string | null;
  pais_codigo: string | null;
  tipo: ReceitaExtraida["tipo"];
  categoria: ReceitaExtraida["categoria"];
  porcoes: number | null;
  tempo_preparo_min: number | null;
  tempo_cozimento_min: number | null;
  dificuldade: ReceitaExtraida["dificuldade"];
  passos: string[];
  dicas: string | null;
  campos_incertos: string[];
  fonte: string;
  imagem_original: string | null;
  imagem_sugerida: string | null;
  ingredientes: (Casamento & { quantidade: number | null; unidade: string | null; observacao: string | null; opcional: boolean; texto_original: string })[];
};

export interface RepositorioImportacao {
  livrosBloqueados(): Promise<Set<string>>;
  hashesConcluidos(): Promise<Set<string>>;
  criarLote(livro: string): Promise<number>;
  iniciar(loteId: number, arquivo: string, pagina: number, hash: string): Promise<number>;
  /** `caminho` começa pelo bucket: "scans/<livro>/<hash>.jpg". */
  salvarScan(caminho: string, bytes: Buffer, tipo: string): Promise<void>;
  concluir(impId: number, receitas: ReceitaParaGravar[], uso: Uso, custoUsd: number): Promise<number>;
  falhar(impId: number, erro: string, uso: Uso, custoUsd: number): Promise<void>;
  paises(): Promise<Set<string>>;
  ingredientes(): Promise<Canonico[]>;
}

export type OpcoesImportacao = { raiz: string; livro?: string; paralelo?: number; simular: boolean; sinal?: AbortSignal };

export type DependenciasImportacao = {
  repo: RepositorioImportacao;
  /** null só com `simular`. */
  provedor: ProvedorIA | null;
  lerArquivo: (caminho: string) => Promise<Buffer>;
  listar: (raiz: string) => Promise<{ livro: string; arquivo: string }[]>;
  log: (linha: string) => void;
};

export type Relatorio = {
  provedor: string;
  arquivos: number;
  paginas: number;
  puladas: number;
  /** Arquivos ignorados por pertencerem a um livro bloqueado. */
  bloqueados: number;
  concluidas: number;
  erros: { arquivo: string; mensagem: string }[];
  receitas: number;
  tokens: Uso;
  custoUsd: number;
  simulado: boolean;
  interrompido: boolean;
};

type Trabalho = { livro: string; arquivo: string; numero: number; pagina: PaginaArquivo; hash: string };

/** Até quantas páginas uma receita pode ocupar (a de origem e as seguintes). */
const PAGINAS_POR_RECEITA = 3;

export function descreverProvedor(p: ProvedorIA | null): string {
  if (!p) return "nenhuma (só estimativa)";
  if (p.nome === "anthropic") return `Claude (${p.modelo})`;
  if (p.nome === "local") return `IA local: ${p.modelo}`;
  return "IA simulada (testes)";
}

/** Nome do livro seguro para caminho no Storage (sem acento, espaço ou barra). */
export function pastaDoLivro(livro: string): string {
  const s = livro.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s || "livro";
}

const ordemNatural = (a: string, b: string) => a.localeCompare(b, "pt-BR", { numeric: true, sensitivity: "base" });

function paraGravar(r: ReceitaExtraida, casamentos: Casamento[], fonte: string, imagemOriginal: string | null, imagemSugerida: string | null): ReceitaParaGravar {
  return {
    titulo: r.titulo,
    nome_original: r.nome_original,
    pais_codigo: r.pais_codigo,
    tipo: r.tipo,
    categoria: r.categoria,
    porcoes: r.porcoes,
    tempo_preparo_min: r.tempo_preparo_min,
    tempo_cozimento_min: r.tempo_cozimento_min,
    dificuldade: r.dificuldade,
    passos: r.passos,
    dicas: r.dicas,
    campos_incertos: r.campos_incertos,
    fonte,
    imagem_original: imagemOriginal,
    imagem_sugerida: imagemSugerida,
    ingredientes: r.ingredientes.map((i, n) => ({
      ...casamentos[n],
      quantidade: i.quantidade,
      unidade: i.unidade,
      observacao: i.observacao,
      opcional: i.opcional,
      texto_original: i.texto_original,
    })),
  };
}

/** Executa `tarefas` com no máximo `limite` ao mesmo tempo; para de começar novas quando `parar()` é verdadeiro. */
async function emPool<T>(itens: T[], limite: number, parar: () => boolean, fazer: (item: T) => Promise<void>) {
  let proximo = 0;
  const trabalhador = async () => {
    while (proximo < itens.length && !parar()) await fazer(itens[proximo++]);
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limite, itens.length)) }, trabalhador));
}

/**
 * Importa os livros escaneados de `raiz` (uma pasta por livro). Cada página é uma unidade de trabalho com
 * hash próprio: o que já foi concluído é pulado, então rodar de novo continua de onde parou.
 */
export async function importarLivros(opcoes: OpcoesImportacao, deps: DependenciasImportacao): Promise<Relatorio> {
  const { repo, provedor, log } = deps;
  if (!provedor && !opcoes.simular) throw new Error("Nenhuma IA configurada: defina o provedor ou use --simular.");
  const paralelo = opcoes.paralelo ?? provedor?.paraleloPadrao ?? 3;
  const parar = () => opcoes.sinal?.aborted ?? false;
  const rel: Relatorio = {
    provedor: descreverProvedor(provedor), arquivos: 0, paginas: 0, puladas: 0, bloqueados: 0, concluidas: 0,
    erros: [], receitas: 0, tokens: { entrada: 0, saida: 0 }, custoUsd: 0, simulado: opcoes.simular, interrompido: false,
  };
  const custoDe = (uso: Uso) => custoUsd(uso, provedor?.nome ?? "anthropic");
  const somar = (uso: Uso) => {
    rel.tokens.entrada += uso.entrada;
    rel.tokens.saida += uso.saida;
    rel.custoUsd += custoDe(uso);
  };

  const [bloqueados, concluidos] = await Promise.all([repo.livrosBloqueados(), repo.hashesConcluidos()]);
  const [paises, canonicos] = opcoes.simular ? [new Set<string>(), [] as Canonico[]] : await Promise.all([repo.paises(), repo.ingredientes()]);

  const lista = (await deps.listar(opcoes.raiz)).filter((a) => !opcoes.livro || a.livro === opcoes.livro);
  const porLivro = new Map<string, string[]>();
  for (const a of lista) porLivro.set(a.livro, [...(porLivro.get(a.livro) ?? []), a.arquivo]);
  const vistos = new Set<string>();

  for (const livro of [...porLivro.keys()].sort(ordemNatural)) {
    if (parar()) break;
    const nomes = porLivro.get(livro)!.sort(ordemNatural);
    if (bloqueados.has(livro)) {
      rel.bloqueados += nomes.length;
      log(`${livro}: livro bloqueado, ignorado.`);
      continue;
    }
    // Todas as páginas do livro, na ordem: as já concluídas também, porque servem de continuação.
    const paginas: Trabalho[] = [];
    for (const arquivo of nomes) {
      try {
        const bytes = await deps.lerArquivo(`${opcoes.raiz}/${livro}/${arquivo}`);
        const lidas = await lerPaginas(bytes, extname(arquivo));
        rel.arquivos++;
        // Hash do arquivo de origem + número da página: não muda se outra versão do sharp/pdfjs
        // reencodar a página de outro jeito (senão uma atualização faria reimportar tudo).
        const doArquivo = createHash("sha256").update(bytes).digest("hex");
        for (const pagina of lidas) {
          const hash = createHash("sha256").update(`${doArquivo}:${pagina.numero}`).digest("hex");
          paginas.push({ livro, arquivo, numero: paginas.length + 1, pagina, hash });
        }
      } catch (e) {
        rel.erros.push({ arquivo: `${livro}/${arquivo}`, mensagem: `Não foi possível ler o arquivo: ${(e as Error).message}` });
      }
    }
    rel.paginas += paginas.length;
    const pendentes = paginas.filter((p) => {
      if (concluidos.has(p.hash) || vistos.has(p.hash)) {
        rel.puladas++;
        return false;
      }
      vistos.add(p.hash);
      return true;
    });
    if (pendentes.length === 0) continue;

    if (opcoes.simular) {
      for (const p of pendentes) {
        somar({ entrada: ESTIMATIVA_PROMPT + estimarTokensImagem(p.pagina.largura, p.pagina.altura), saida: ESTIMATIVA_SAIDA_POR_PAGINA });
      }
      log(`${livro}: ${pendentes.length} página(s) a importar (simulação).`);
      continue;
    }

    const loteId = await repo.criarLote(livro);
    const pasta = pastaDoLivro(livro);
    await emPool(pendentes, paralelo, parar, async (t) => {
      const rotulo = `${livro}/${t.arquivo}${t.pagina.numero > 1 || /\.pdf$/i.test(t.arquivo) ? ` (p. ${t.pagina.numero} do arquivo)` : ""}`;
      const impId = await repo.iniciar(loteId, t.arquivo, t.pagina.numero, t.hash);
      const uso: Uso = { entrada: 0, saida: 0 };
      const acumular = (u: Uso) => { uso.entrada += u.entrada; uso.saida += u.saida; };
      try {
        const lido = await extrairReceitas(provedor!, [t.pagina], { paises, modo: "pagina" });
        acumular(lido.uso);
        const receitas = lido.extracao.receitas;
        const ultima = receitas.at(-1);
        if (ultima?.continua_na_proxima_pagina) {
          const indice = paginas.indexOf(t);
          let completa: ReceitaExtraida | null = null;
          for (let fim = indice + 2; fim <= Math.min(paginas.length, indice + PAGINAS_POR_RECEITA); fim++) {
            const juntas = paginas.slice(indice, fim).map((p) => p.pagina);
            const cont = await extrairReceitas(provedor!, juntas, { paises, modo: "continuacao" });
            acumular(cont.uso);
            const r = cont.extracao.receitas[0];
            if (!r) break;
            completa = r;
            if (!r.continua_na_proxima_pagina) break;
          }
          const final = completa ? { ...completa, foto: ultima.foto } : { ...ultima };
          if (!completa || completa.continua_na_proxima_pagina) {
            final.campos_incertos = [...new Set([...final.campos_incertos, "passos"])].sort();
          }
          final.continua_na_proxima_pagina = false;
          receitas[receitas.length - 1] = final;
        }

        const original = `scans/${pasta}/${t.hash}.jpg`;
        await repo.salvarScan(original, t.pagina.bytes, "image/jpeg");
        const paraBanco: ReceitaParaGravar[] = [];
        for (const [n, r] of receitas.entries()) {
          let sugerida: string | null = null;
          if (r.foto) {
            sugerida = `scans/recortes/${t.hash}-${n + 1}.jpg`;
            await repo.salvarScan(sugerida, await recortarFoto(t.pagina.bytes, r.foto), "image/jpeg");
          }
          paraBanco.push(paraGravar(r, casarIngredientes(r.ingredientes, canonicos), `${livro}, p. ${t.numero}`, original, sugerida));
        }
        const gravadas = await repo.concluir(impId, paraBanco, uso, custoDe(uso));
        somar(uso);
        rel.concluidas++;
        rel.receitas += gravadas;
        log(`ok   ${rotulo}: ${gravadas} receita(s)`);
      } catch (e) {
        const mensagem = (e as Error).message || String(e);
        somar(uso);
        rel.erros.push({ arquivo: rotulo, mensagem });
        log(`erro ${rotulo}: ${mensagem}`);
        try {
          await repo.falhar(impId, mensagem, uso, custoDe(uso));
        } catch (e2) {
          log(`erro ao registrar a falha de ${rotulo}: ${(e2 as Error).message}`);
        }
      }
    });
  }
  rel.interrompido = parar();
  return rel;
}
