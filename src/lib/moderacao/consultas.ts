import "server-only";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Status = "pendente" | "aprovada" | "rejeitada";
export type EnvioReceita = { id: number; titulo: string; slug: string; status: Status; motivo: string | null; edicaoDe: string | null; criadoEm: string };
export type EnvioFoto = { id: number; legenda: string | null; status: Status; motivo: string | null; receita: string; slug: string; criadoEm: string };

/** Receitas e fotos enviadas pelo usuário (a RLS já restringe ao que ele pode ver). */
export async function meusEnvios(uid: string): Promise<{ receitas: EnvioReceita[]; fotos: EnvioFoto[] }> {
  const supabase = await criarClienteServidor();
  const [{ data: rs }, { data: fs }] = await Promise.all([
    supabase.from("receitas").select("id, titulo, slug, status, motivo_rejeicao, revisao_de, criado_em")
      .eq("autor_id", uid).order("criado_em", { ascending: false }).limit(100),
    supabase.from("fotos_pratos").select("id, legenda, status, motivo_rejeicao, criado_em, receita:receitas(titulo, slug)")
      .eq("usuario_id", uid).order("criado_em", { ascending: false }).limit(100),
  ]);
  const idsOriginais = [...new Set((rs ?? []).flatMap((r) => (r.revisao_de ? [r.revisao_de] : [])))];
  const { data: originais } = idsOriginais.length
    ? await supabase.from("receitas").select("id, titulo").in("id", idsOriginais)
    : { data: [] as { id: number; titulo: string }[] };
  const tituloDe = new Map((originais ?? []).map((o) => [o.id, o.titulo]));
  return {
    receitas: (rs ?? []).map((r) => ({
      id: r.id, titulo: r.titulo, slug: r.slug, status: r.status, motivo: r.motivo_rejeicao,
      edicaoDe: r.revisao_de ? tituloDe.get(r.revisao_de) ?? r.titulo : null, criadoEm: r.criado_em,
    })),
    fotos: (fs ?? []).map((f) => ({
      id: f.id, legenda: f.legenda, status: f.status, motivo: f.motivo_rejeicao,
      receita: f.receita?.titulo ?? "", slug: f.receita?.slug ?? "", criadoEm: f.criado_em,
    })),
  };
}
