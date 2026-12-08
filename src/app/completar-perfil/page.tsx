import type { Metadata } from "next";
import { exigirEstado } from "@/lib/exigir-estado";
import { listarPaises } from "@/lib/perfil/dados";
import { CamposPerfil } from "@/components/perfil/CamposPerfil";
import { FormCompletar } from "./FormCompletar";

export const metadata: Metadata = { title: "Complete seu perfil" };

export default async function CompletarPerfil() {
  const { supabase, usuario } = await exigirEstado("/completar-perfil");
  const [{ data: perfil }, paises] = await Promise.all([
    supabase.from("profiles").select("nome, sobrenome, data_nascimento, pais_codigo, estado, cidade, aceite_termos_em").eq("user_id", usuario!.id).single(),
    listarPaises(supabase),
  ]);
  const meta = usuario!.user_metadata ?? {};
  const [nomeSocial, ...resto] = String(meta.full_name ?? meta.name ?? "").split(" ");
  const valores = {
    ...perfil,
    nome: perfil?.nome ?? (nomeSocial || null),
    sobrenome: perfil?.sobrenome ?? (resto.join(" ") || null),
    pais_codigo: perfil?.pais_codigo?.trim() ?? null,
  };

  return (
    <section className="cartao linho" style={{ maxWidth: 560, margin: "1rem auto" }}>
      <h1 style={{ fontSize: "2rem", margin: 0 }}>Complete seu perfil</h1>
      <span className="onda" />
      <p className="meta" style={{ margin: ".9rem 0 .4rem" }}>Só falta isso para você enviar receitas e fotos. É preciso ter pelo menos 13 anos.</p>
      <FormCompletar precisaAceite={!perfil?.aceite_termos_em}>
        <CamposPerfil paises={paises} valores={valores} />
      </FormCompletar>
    </section>
  );
}
