import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { urlPublica } from "@/lib/imagens/urls";
import type { Database } from "@/lib/supabase/tipos";

/**
 * Depois de aprovar: cada receita aprovada sem foto e com foto sugerida pelo importador ("scans/recortes/…")
 * ganha a foto em fotos/receitas/<id>.jpg (bucket público). `supabase` é o cliente de quem aprovou e precisa
 * ser moderador; a cópia entre buckets usa a service role. Falhas numa receita não impedem as outras.
 */
export async function publicarFotosSugeridas(supabase: SupabaseClient<Database>, filtro: { id: number } | { lote: number | null }) {
  const { data: moderador } = await supabase.rpc("eh_moderador");
  if (!moderador) return;
  let q = supabase.from("receitas").select("id, imagem_sugerida")
    .eq("status", "aprovada").is("imagem", null).not("imagem_sugerida", "is", null).limit(200);
  if ("id" in filtro) q = q.eq("id", filtro.id);
  else if (filtro.lote != null) q = q.eq("lote_id", filtro.lote);
  const { data } = await q;
  if (!data?.length) return;
  const admin = criarClienteAdmin();
  for (const r of data) {
    const chave = r.imagem_sugerida!.match(/^scans\/(recortes\/[\w.-]+\.jpg)$/)?.[1];
    if (!chave) continue;
    const { data: arquivo } = await admin.storage.from("scans").download(chave);
    if (!arquivo) continue;
    const destino = `receitas/${r.id}.jpg`;
    const { error } = await admin.storage.from("fotos").upload(destino, arquivo, { contentType: "image/jpeg", upsert: true });
    if (error) continue;
    await supabase.from("receitas").update({ imagem: urlPublica(`fotos/${destino}`) }).eq("id", r.id).is("imagem", null);
  }
}
