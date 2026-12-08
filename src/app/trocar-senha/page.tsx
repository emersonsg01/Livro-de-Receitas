import type { Metadata } from "next";
import { cookies } from "next/headers";
import { exigirEstado } from "@/lib/exigir-estado";
import { FormSenha } from "@/components/perfil/FormSenha";

export const metadata: Metadata = { title: "Nova senha" };

export default async function TrocarSenha() {
  const { estado } = await exigirEstado("/trocar-senha");
  const recuperacao = (await cookies()).get("lr-recuperacao")?.value === "1";
  const obrigatoria = estado.logado && estado.precisaTrocarSenha;
  return (
    <section className="cartao linho cartao-estreito">
      <h1 style={{ fontSize: "2rem", margin: 0 }}>Crie uma nova senha</h1>
      <span className="onda" />
      <p className="meta" style={{ margin: ".9rem 0 .4rem" }}>
        {obrigatoria ? "Por segurança, troque a senha provisória antes de continuar." : "Escolha uma senha nova para sua conta."}
      </p>
      <FormSenha origem="obrigatoria" pedirAtual={!recuperacao} />
    </section>
  );
}
