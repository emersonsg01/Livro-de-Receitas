import type { Metadata } from "next";
import { BotoesSociais } from "@/components/auth/BotoesSociais";
import { FormCadastro } from "./FormCadastro";

export const metadata: Metadata = { title: "Criar conta" };

export default function Cadastro() {
  return (
    <section className="cartao linho cartao-estreito">
      <h1 style={{ fontSize: "2rem", margin: 0 }}>Criar conta</h1>
      <span className="onda" />
      <p className="meta" style={{ margin: ".9rem 0 1.2rem" }}>É preciso ter pelo menos 13 anos.</p>
      <BotoesSociais volta="/" />
      <div className="divisor">ou com e-mail</div>
      <FormCadastro />
    </section>
  );
}
