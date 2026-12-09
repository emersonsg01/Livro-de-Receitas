import { creditoDoCommons, type CreditoImagem } from "./commons";

// Aplica fotos do Wikimedia Commons como capa das receitas (lista em data/fotos-commons.json).
// A foto é baixada, reduzida e guardada no bucket "fotos" do próprio projeto; o crédito vai junto.

export type ItemFoto = { slug: string; arquivo: string };
type Meta = Record<string, { value?: string } | undefined>;

export interface DepsFotos {
  receita(slug: string): Promise<{ id: number; imagem: string | null } | null>;
  info(arquivo: string): Promise<{ url: string; meta: Meta }>;
  baixar(url: string): Promise<Buffer>;
  preparar(bytes: Buffer): Promise<Buffer>;
  /** Guarda em fotos/<chave> e devolve a URL pública. */
  enviar(chave: string, bytes: Buffer): Promise<string>;
  gravar(id: number, imagem: string, credito: CreditoImagem): Promise<void>;
  log(msg: string): void;
}

export type ResultadoFotos = { aplicadas: string[]; puladas: string[]; ausentes: string[]; recusadas: string[]; erros: { slug: string; erro: string }[] };

export async function aplicarFotosCommons(lista: ItemFoto[], d: DepsFotos, op: { forcar: boolean }): Promise<ResultadoFotos> {
  const r: ResultadoFotos = { aplicadas: [], puladas: [], ausentes: [], recusadas: [], erros: [] };
  for (const { slug, arquivo } of lista) {
    try {
      const receita = await d.receita(slug);
      if (!receita) { r.ausentes.push(slug); continue; }
      if (receita.imagem && !op.forcar) { r.puladas.push(slug); continue; }
      const { url, meta } = await d.info(arquivo);
      const credito = creditoDoCommons(arquivo, meta);
      if (!credito) { r.recusadas.push(slug); d.log(`${slug}: licença não livre, pulada`); continue; }
      const bytes = await d.preparar(await d.baixar(url));
      const publica = await d.enviar(`${receita.id}/commons.jpg`, bytes);
      await d.gravar(receita.id, publica, credito);
      r.aplicadas.push(slug);
      d.log(`${slug}: ok (${credito.autor}, ${credito.licenca})`);
    } catch (e) {
      r.erros.push({ slug, erro: e instanceof Error ? e.message : String(e) });
      d.log(`${slug}: erro — ${e instanceof Error ? e.message : e}`);
    }
  }
  return r;
}
