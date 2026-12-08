import type { Metadata } from "next";
import Link from "next/link";
import { exigirEstado } from "@/lib/exigir-estado";
import { listarPaises } from "@/lib/perfil/dados";
import { CamposPerfil } from "@/components/perfil/CamposPerfil";
import { FormSenha } from "@/components/perfil/FormSenha";
import { OpcoesTema } from "@/components/tema/SeletorTema";
import { FormDados } from "./FormDados";
import { sair } from "./actions";
import { meusEnvios } from "@/lib/moderacao/consultas";
import { MeusEnvios } from "@/components/perfil/MeusEnvios";

export const metadata: Metadata = { title: "Meu perfil" };

export default async function Perfil({ searchParams }: PageProps<"/perfil">) {
  const enviada = (await searchParams).enviada === "1";
  const { supabase, usuario } = await exigirEstado("/perfil");
  const [{ data: perfil }, paises, envios] = await Promise.all([
    supabase.from("profiles").select("nome, sobrenome, data_nascimento, pais_codigo, estado, cidade").eq("user_id", usuario!.id).single(),
    listarPaises(supabase),
    meusEnvios(usuario!.id),
  ]);
  const temSenha = usuario!.app_metadata?.providers?.includes("email") ?? usuario!.app_metadata?.provider === "email";

  return (
    <div style={{ display: "grid", gap: "1.5rem", maxWidth: 720, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", gap: "1rem", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ fontSize: "2.2rem", margin: 0 }}>Olá, {perfil?.nome}</h1>
          <span className="onda" />
          <p className="meta" style={{ marginTop: ".6rem" }}>{usuario!.email}</p>
        </div>
        <form action={sair}><button className="btn btn-sec">Sair</button></form>
      </header>

      {enviada && (
        <p className="aviso-ok" role="status">Receita enviada para revisão. Avisaremos aqui quando for aprovada.</p>
      )}

      <MeusEnvios receitas={envios.receitas} fotos={envios.fotos} />

      <section className="cartao linho" aria-labelledby="t-dados">
        <h2 id="t-dados" style={{ margin: 0, fontSize: "1.4rem" }}>Seus dados</h2>
        <FormDados>
          <CamposPerfil paises={paises} valores={{ ...perfil, pais_codigo: perfil?.pais_codigo?.trim() ?? null }} />
        </FormDados>
      </section>

      <section className="cartao linho" aria-labelledby="t-aparencia">
        <h2 id="t-aparencia" style={{ margin: "0 0 .6rem", fontSize: "1.4rem" }}>Aparência</h2>
        <div className="tema-menu aberto" style={{ position: "static", width: "100%", maxWidth: 360, boxShadow: "none" }}>
          <OpcoesTema />
        </div>
      </section>

      {temSenha && (
        <section className="cartao linho" aria-labelledby="t-senha">
          <h2 id="t-senha" style={{ margin: 0, fontSize: "1.4rem" }}>Senha</h2>
          <FormSenha origem="perfil" pedirAtual />
        </section>
      )}

      <p className="meta" style={{ textAlign: "center" }}><Link className="link" href="/perfil/excluir">Excluir minha conta</Link></p>
    </div>
  );
}
