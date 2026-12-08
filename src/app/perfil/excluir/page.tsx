import type { Metadata } from "next";
import Link from "next/link";
import { exigirEstado } from "@/lib/exigir-estado";
import { FormExcluir } from "./FormExcluir";

export const metadata: Metadata = { title: "Excluir minha conta" };

export default async function ExcluirConta() {
  const { estado } = await exigirEstado("/perfil/excluir");
  const papel = estado.logado ? estado.papel : null;

  return (
    <div style={{ display: "grid", gap: "1.5rem", maxWidth: 640, margin: "0 auto" }}>
      <header>
        <p className="meta"><Link className="link" href="/perfil">← Meu perfil</Link></p>
        <h1 style={{ fontSize: "2.2rem", margin: 0 }}>Excluir minha conta</h1>
        <span className="onda" />
      </header>
      <section className="cartao linho" aria-labelledby="t-oque">
        <h2 id="t-oque" style={{ margin: 0, fontSize: "1.3rem" }}>O que acontece</h2>
        <ul style={{ lineHeight: 1.7 }}>
          <li>Seus dados de cadastro e o acesso à conta são apagados.</li>
          <li>Suas fotos de pratos e as receitas ainda não aprovadas são apagadas.</li>
          <li>As receitas já publicadas continuam no livro, sem o seu nome (aparecem como “autor removido”).</li>
          <li>Não dá para desfazer.</li>
        </ul>
      </section>
      <section className="cartao linho" aria-labelledby="t-confirmar">
        <h2 id="t-confirmar" style={{ margin: "0 0 .6rem", fontSize: "1.3rem" }}>Confirmar</h2>
        {papel === "admin"
          ? <p className="meta">A conta do administrador não pode ser excluída por aqui.</p>
          : <FormExcluir />}
      </section>
    </div>
  );
}
