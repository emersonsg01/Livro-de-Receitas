"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { errosPorCampo, lerFormReceita, paraPayload, receitaSchema } from "@/lib/receitas/envio";
import type { EstadoReceita } from "@/components/receitas/FormReceita";
import { publicarFotosSugeridas } from "@/lib/moderacao/foto-sugerida";

export async function aprovar(id: number): Promise<void> {
  const supabase = await criarClienteServidor();
  const { data: aprovada, error } = await supabase.rpc("aprovar_receita", { alvo: id });
  if (error) redirect(`/admin/receitas/${id}?erro=${error.message.includes("ingredientes_sugeridos") ? "sugestoes" : "falhou"}`);
  await publicarFotosSugeridas(supabase, { id: aprovada ?? id });
  redirect("/admin/receitas?ok=aprovada");
}

export async function recusar(id: number, _: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 3) return { erro: "Escreva o motivo (pelo menos 3 letras)." };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("rejeitar_receita", { alvo: id, motivo: motivo.slice(0, 500) });
  if (error) return { erro: "Não foi possível recusar. Atualize a página e tente de novo." };
  redirect("/admin/receitas?ok=recusada");
}

export async function aprovarLote(lote: number | null): Promise<void> {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("aprovar_lote", { lote: lote ?? undefined });
  if (!error) await publicarFotosSugeridas(supabase, { lote });
  const filtro = lote != null ? `lote=${lote}&` : "";
  redirect(error ? `/admin/receitas?${filtro}erro=falhou` : `/admin/receitas?${filtro}ok=lote&n=${data ?? 0}`);
}

export async function ligarPrato(id: number, form: FormData): Promise<void> {
  const supabase = await criarClienteServidor();
  const nomeNovo = String(form.get("pratoNovo") ?? "").trim();
  let prato = Number.parseInt(String(form.get("pratoId") ?? ""), 10);
  if (form.get("acao") === "criar") {
    if (nomeNovo.length < 3) redirect(`/admin/receitas/${id}?erro=prato`);
    const { data, error } = await supabase.rpc("criar_prato", { nome: nomeNovo.slice(0, 120) });
    if (error || !data) redirect(`/admin/receitas/${id}?erro=falhou`);
    prato = data;
  }
  if (!Number.isInteger(prato) || prato <= 0) redirect(`/admin/receitas/${id}?erro=prato`);
  const { error } = await supabase.rpc("ligar_prato", { alvo: id, prato });
  redirect(`/admin/receitas/${id}?${error ? "erro=falhou" : "ok=ligada"}`);
}

export async function juntar(id: number, form: FormData): Promise<void> {
  const outra = Number.parseInt(String(form.get("outra") ?? ""), 10);
  if (!Number.isInteger(outra)) redirect(`/admin/receitas/${id}?erro=juntar`);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("juntar_receitas", { principal: id, outra });
  redirect(`/admin/receitas/${id}?${error ? "erro=juntar" : "ok=juntadas"}`);
}

export async function salvarModeracao(id: number, _: EstadoReceita, form: FormData): Promise<EstadoReceita> {
  const r = receitaSchema.safeParse(lerFormReceita(form));
  if (!r.success) return { erro: "Confira os campos destacados.", campos: errosPorCampo(r.error) };
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("salvar_receita_moderacao", { alvo: id, dados: paraPayload(r.data) as never });
  if (error) return { erro: "Não foi possível salvar. Tente de novo." };
  redirect(`/admin/receitas/${id}?ok=salva`);
}

/** Resolve um ingrediente sugerido pela IA: cria no cadastro ou liga a um existente. */
export async function resolverSugestao(id: number, linha: number, form: FormData): Promise<void> {
  const criar = form.get("acao") === "criar";
  const ingrediente = Number.parseInt(String(form.get("ingrediente") ?? ""), 10);
  if (!criar && !(ingrediente > 0)) redirect(`/admin/receitas/${id}?erro=sugestao`);
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("resolver_sugestao", criar ? { linha, criar: true } : { linha, ingrediente });
  redirect(`/admin/receitas/${id}?${error ? "erro=falhou" : "ok=sugestao"}`);
}

export async function descartarFotoSugerida(id: number): Promise<void> {
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("descartar_imagem_sugerida", { alvo: id });
  redirect(`/admin/receitas/${id}?${error ? "erro=falhou" : "ok=foto_descartada"}`);
}
