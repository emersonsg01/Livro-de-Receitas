/**
 * Põe fotos do Wikimedia Commons como capa das receitas listadas em data/fotos-commons.json.
 * Só licenças livres (CC0, domínio público, CC BY, CC BY-SA); o crédito aparece na página da receita.
 * Lê .env.local (Supabase e service role). Receitas que já têm foto são puladas, a menos que use --forcar.
 *
 *   npm run fotos:commons            # aplica nas receitas sem foto
 *   npm run fotos:commons -- --forcar
 */
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "../src/lib/supabase/tipos";
import { aplicarFotosCommons, type ItemFoto } from "../src/lib/imagens/fotos-commons";

const UA = "LivroDeReceitas/1.0 (aplicação de fotos com licença livre)";
const espera = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function falhar(msg: string): never {
  console.error(`Erro: ${msg}`);
  process.exit(1);
}

async function buscar(url: string): Promise<Response> {
  for (let t = 0; ; t++) {
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (r.ok) return r;
    if (t >= 4 || (r.status !== 429 && r.status < 500)) throw new Error(`HTTP ${r.status} em ${new URL(url).host}`);
    await espera(10_000 * (t + 1)); // o Commons pede calma com muitas requisições
  }
}

async function main() {
  const { values } = parseArgs({ options: { forcar: { type: "boolean", default: false }, lista: { type: "string", default: "data/fotos-commons.json" } } });
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? falhar("NEXT_PUBLIC_SUPABASE_URL ausente (.env.local).");
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? falhar("SUPABASE_SERVICE_ROLE_KEY ausente (.env.local).");
  const db = createClient<Database>(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  const lista = JSON.parse(readFileSync(values.lista!, "utf8")) as ItemFoto[];
  console.log(`${lista.length} foto(s) na lista; projeto ${url}${values.forcar ? " — substituindo as que já existem" : ""}`);

  const r = await aplicarFotosCommons(lista, {
    async receita(slug) {
      const { data, error } = await db.from("receitas").select("id, imagem").eq("slug", slug).eq("status", "aprovada").maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async info(arquivo) {
      await espera(1500);
      const u = new URL("https://commons.wikimedia.org/w/api.php");
      Object.entries({ action: "query", format: "json", titles: arquivo, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "1600" })
        .forEach(([k, v]) => u.searchParams.set(k, v));
      const j = await (await buscar(u.toString())).json();
      const ii = (Object.values(j.query?.pages ?? {})[0] as { imageinfo?: { thumburl?: string; url: string; extmetadata: Record<string, { value?: string }> }[] })?.imageinfo?.[0];
      if (!ii) throw new Error(`arquivo não encontrado no Commons: ${arquivo}`);
      return { url: ii.thumburl ?? ii.url, meta: ii.extmetadata };
    },
    async baixar(u) {
      return Buffer.from(await (await buscar(u)).arrayBuffer());
    },
    preparar: (b) => sharp(b).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
    async enviar(caminho, bytes) {
      const { error } = await db.storage.from("fotos").upload(caminho, bytes, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(`upload: ${error.message}`);
      // ?v= evita que o navegador/CDN mostre uma versão antiga ao substituir (--forcar)
      return `${db.storage.from("fotos").getPublicUrl(caminho).data.publicUrl}?v=${Date.now()}`;
    },
    async gravar(id, imagem, credito) {
      const { error } = await db.from("receitas").update({ imagem, imagem_credito: credito as unknown as Json }).eq("id", id);
      if (error) throw new Error(error.message);
    },
    log: (m) => console.log(`  ${m}`),
  }, { forcar: values.forcar! });

  console.log(`\nAplicadas: ${r.aplicadas.length} · já tinham foto: ${r.puladas.length} · receita não encontrada: ${r.ausentes.length} · licença recusada: ${r.recusadas.length} · erros: ${r.erros.length}`);
  if (r.ausentes.length) console.log(`Não encontradas (ou não aprovadas): ${r.ausentes.join(", ")}`);
  if (r.erros.length) process.exitCode = 1;
}
main();
