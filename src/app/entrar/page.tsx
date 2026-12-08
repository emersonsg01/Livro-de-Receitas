import type { Metadata } from "next";
import { BotoesSociais } from "@/components/auth/BotoesSociais";
import { caminhoSeguro } from "@/lib/caminho-seguro";
import { FormEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const volta = caminhoSeguro(sp.volta);
  return (
    <section className="cartao linho cartao-estreito">
      <h1 style={{ fontSize: "2rem", margin: 0 }}>Entrar</h1>
      <span className="onda" />
      <p className="meta" style={{ margin: ".9rem 0 1.2rem" }}>Acesse para enviar receitas e fotos dos seus pratos.</p>
      {sp.erro === "provedor" && <p className="erro" role="alert">Não foi possível entrar com esse provedor agora.</p>}
      {sp.erro === "link" && <p className="erro" role="alert">O link expirou ou já foi usado. Tente de novo.</p>}
      <BotoesSociais volta={volta} />
      <div className="divisor">ou com e-mail</div>
      <FormEntrar volta={volta} />
    </section>
  );
}
