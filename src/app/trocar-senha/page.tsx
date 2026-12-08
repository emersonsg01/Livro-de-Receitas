import type { Metadata } from "next";
import { exigirEstado } from "@/lib/exigir-estado";
import { FormSenha } from "@/components/perfil/FormSenha";
import { sessaoDeRecuperacao } from "@/lib/auth/sessao-recuperacao";

export const metadata: Metadata = { title: "Nova senha" };

export default async function TrocarSenha() {
  const { supabase, estado } = await exigirEstado("/trocar-senha");
  const recuperacao = await sessaoDeRecuperacao(supabase);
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
