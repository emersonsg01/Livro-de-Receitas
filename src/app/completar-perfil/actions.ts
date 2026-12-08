"use server";

import { redirect } from "next/navigation";
import { exigirEstado } from "@/lib/exigir-estado";
import { MSG_IDADE, perfilSchema } from "@/lib/perfil/validacao";
import type { EstadoForm } from "@/app/entrar/actions";

/** Valida e grava os dados do perfil. Usado em /completar-perfil e em /perfil. */
export async function gravarPerfil(form: FormData, exigirAceite: boolean, caminho: "/completar-perfil" | "/perfil"): Promise<EstadoForm> {
  const { supabase, usuario } = await exigirEstado(caminho);
  if (!usuario) redirect("/entrar");

  const r = perfilSchema.safeParse({
    nome: form.get("nome"), sobrenome: form.get("sobrenome"), dataNascimento: form.get("dataNascimento"),
    paisCodigo: form.get("paisCodigo"), estado: form.get("estado"), cidade: form.get("cidade"),
  });
  if (!r.success) return { erro: r.error.issues[0].message };
  if (exigirAceite && form.get("aceite") !== "on") return { erro: "Você precisa aceitar os Termos e a Política de Privacidade." };

  const { error } = await supabase.from("profiles").update({
    nome: r.data.nome, sobrenome: r.data.sobrenome, data_nascimento: r.data.dataNascimento,
    pais_codigo: r.data.paisCodigo, estado: r.data.estado, cidade: r.data.cidade,
    ...(exigirAceite ? { aceite_termos_em: new Date().toISOString() } : {}),
  }).eq("user_id", usuario.id);
  if (error) return { erro: error.message.includes("idade_minima") ? MSG_IDADE : "Não foi possível salvar agora. Tente de novo." };
  return { ok: "Perfil salvo." };
}

export async function salvarPerfil(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const r = await gravarPerfil(form, form.get("precisaAceite") === "1", "/completar-perfil");
  if (r.erro) return r;
  redirect("/");
}
