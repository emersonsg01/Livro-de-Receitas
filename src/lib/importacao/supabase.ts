import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/tipos";
import type { RepositorioImportacao } from "./nucleo";

// Sem "server-only": usado pelo importador (CLI). Usa a service role, que nunca vai ao navegador.
type Cliente = SupabaseClient<Database>;

export function criarClienteServico(url: string, chaveServico: string): Cliente {
  return createClient<Database>(url, chaveServico, { auth: { persistSession: false, autoRefreshToken: false } });
}

function exigir<T>(r: { data: T | null; error: { message: string } | null }, oQue: string): T {
  if (r.error) throw new Error(`${oQue}: ${r.error.message}`);
  return r.data as T;
}

/** "scans/<resto>" → bucket "scans" e chave "<resto>". */
function separarBucket(caminho: string): { bucket: string; chave: string } {
  const i = caminho.indexOf("/");
  return { bucket: caminho.slice(0, i), chave: caminho.slice(i + 1) };
}

export function repositorioSupabase(db: Cliente): RepositorioImportacao {
  return {
    async livrosBloqueados() {
      const linhas = exigir(await db.from("livros_bloqueados").select("livro"), "livros bloqueados");
      return new Set(linhas.map((l) => l.livro));
    },
    async hashesConcluidos() {
      const hashes = new Set<string>();
      for (let de = 0; ; de += 1000) {
        const linhas = exigir(await db.from("importacoes").select("hash").eq("status", "concluida").order("id").range(de, de + 999), "importações");
        for (const l of linhas) hashes.add(l.hash);
        if (linhas.length < 1000) return hashes;
      }
    },
    async criarLote(livro) {
      const r = await db.from("lotes").insert({ livro }).select("id").single();
      return exigir(r, "criar lote").id;
    },
    async iniciar(loteId, arquivo, pagina, hash) {
      const r = await db.from("importacoes").insert({ lote_id: loteId, arquivo, pagina, hash, status: "processando" }).select("id").single();
      return exigir(r, "registrar importação").id;
    },
    async salvarScan(caminho, bytes, tipo) {
      const { bucket, chave } = separarBucket(caminho);
      const { error } = await db.storage.from(bucket).upload(chave, bytes, { contentType: tipo, upsert: true });
      if (error) throw new Error(`salvar ${caminho}: ${error.message}`);
    },
    async concluir(impId, receitas, uso, custoUsd) {
      exigir(await db.from("importacoes").update({ tokens_entrada: uso.entrada, tokens_saida: uso.saida, custo_usd: custoUsd }).eq("id", impId).select("id"), "tokens");
      return exigir(await db.rpc("gravar_importacao", { imp: impId, receitas: receitas as unknown as Json }), "gravar receitas");
    },
    async falhar(impId, erro, uso, custoUsd) {
      const r = await db.from("importacoes")
        .update({ status: "erro", erro: erro.slice(0, 1000), tokens_entrada: uso.entrada, tokens_saida: uso.saida, custo_usd: custoUsd })
        .eq("id", impId).eq("status", "processando").select("id");
      exigir(r, "registrar erro");
    },
    async paises() {
      const linhas = exigir(await db.from("paises").select("codigo"), "países");
      return new Set(linhas.map((l) => l.codigo));
    },
    async ingredientes() {
      const todos: { id: number; nome: string; sinonimos: string[] }[] = [];
      for (let de = 0; ; de += 1000) {
        const linhas = exigir(await db.from("ingredientes").select("id, nome, sinonimos").order("id").range(de, de + 999), "ingredientes");
        todos.push(...linhas);
        if (linhas.length < 1000) return todos;
      }
    },
  };
}
