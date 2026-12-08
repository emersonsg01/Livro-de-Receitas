"use client";

import Link from "next/link";
import { useState } from "react";
import type { EnvioFoto, EnvioReceita, Status } from "@/lib/moderacao/consultas";

const ROTULO: Record<Status, string> = { pendente: "Aguardando revisão", aprovada: "Aprovada", rejeitada: "Recusada" };
const data = (s: string) => new Date(s).toLocaleDateString("pt-BR");

function Selo({ s }: { s: Status }) {
  return <span className={`selo selo-${s}`}>{ROTULO[s]}</span>;
}

export function MeusEnvios({ receitas, fotos }: { receitas: EnvioReceita[]; fotos: EnvioFoto[] }) {
  const [aba, setAba] = useState<"receitas" | "fotos">("receitas");
  return (
    <section className="cartao linho" aria-labelledby="t-envios">
      <h2 id="t-envios" style={{ margin: "0 0 .6rem", fontSize: "1.4rem" }}>Meus envios</h2>
      <div className="seg abas" role="tablist" aria-label="Tipo de envio">
        {(["receitas", "fotos"] as const).map((a) => (
          <button key={a} type="button" role="tab" id={`aba-${a}`} aria-selected={aba === a} aria-controls={`painel-${a}`}
            className={aba === a ? "on" : undefined} onClick={() => setAba(a)}>
            {a === "receitas" ? `Receitas (${receitas.length})` : `Fotos (${fotos.length})`}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`painel-${aba}`} aria-labelledby={`aba-${aba}`}>
        {aba === "receitas" ? (
          receitas.length ? (
            <ul className="lista-envios">
              {receitas.map((r) => (
                <li key={r.id}>
                  <div>
                    {r.edicaoDe ? <span>Edição de {r.edicaoDe}</span>
                      : r.status === "rejeitada" ? <span>{r.titulo}</span>
                      : <Link className="link" href={`/receitas/${r.slug}`}>{r.titulo}</Link>}
                    <small className="meta"> · {data(r.criadoEm)}</small>
                    {r.status === "rejeitada" && r.motivo && <p className="meta">Motivo: {r.motivo}</p>}
                  </div>
                  <Selo s={r.status} />
                </li>
              ))}
            </ul>
          ) : <p className="meta">Você ainda não enviou receitas. <Link className="link" href="/adicionar">Adicionar receita</Link></p>
        ) : fotos.length ? (
          <ul className="lista-envios">
            {fotos.map((f) => (
              <li key={f.id}>
                <div>
                  <span>{f.legenda ?? "Foto sem legenda"}</span>
                  {f.slug && <> — <Link className="link" href={`/receitas/${f.slug}`}>{f.receita}</Link></>}
                  <small className="meta"> · {data(f.criadoEm)}</small>
                  {f.status === "rejeitada" && f.motivo && <p className="meta">Motivo: {f.motivo}</p>}
                </div>
                <Selo s={f.status} />
              </li>
            ))}
          </ul>
        ) : <p className="meta">Você ainda não enviou fotos.</p>}
      </div>
    </section>
  );
}
