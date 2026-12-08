import type { Metadata } from "next";
import { listarPratos } from "@/lib/receitas/consultas";
import { CartaoPrato } from "@/components/receitas/CartaoPrato";

export const metadata: Metadata = { title: "Pratos pelo mundo" };

export default async function Pratos() {
  const pratos = await listarPratos();
  return (
    <>
      <div className="secao-tit" style={{ marginTop: 0 }}>
        <div><h1 style={{ fontSize: "2.2rem", margin: 0 }}>Um prato, muitas histórias</h1><span className="onda" /></div>
        <span className="meta">o mesmo prato nas suas versões ao redor do mundo</span>
      </div>
      {pratos.length ? (
        <div className="grade">
          {pratos.map((p) => <CartaoPrato key={p.id} p={p} />)}
        </div>
      ) : <p className="meta">Ainda não há pratos com variações publicadas.</p>}
    </>
  );
}
