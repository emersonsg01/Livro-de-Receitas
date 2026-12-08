"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { gravarPerfil } from "@/app/completar-perfil/actions";
import { normalizarAparencia, normalizarTema, type Aparencia, type Tema } from "@/lib/tema/tema";
import type { EstadoForm } from "@/app/entrar/actions";

export async function salvarDadosPerfil(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  return gravarPerfil(form, false, "/perfil");
}

/** Chamado pelo ProvedorTema quando o usuário logado troca tema/aparência. */
export async function salvarPreferenciasTema(p: { tema: Tema; aparencia: Aparencia }): Promise<void> {
  const supabase = await criarClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from("profiles").update({ tema: normalizarTema(p.tema), aparencia: normalizarAparencia(p.aparencia) }).eq("user_id", user.id);
}

export async function sair(): Promise<void> {
  const supabase = await criarClienteServidor();
  await supabase.auth.signOut();
  redirect("/");
}
