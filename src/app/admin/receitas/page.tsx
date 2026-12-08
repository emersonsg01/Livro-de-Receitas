import type { Metadata } from "next";
import Link from "next/link";
import { filaReceitas } from "@/lib/moderacao/consultas";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { ConfirmarLote } from "@/components/admin/ConfirmarLote";
import { aprovarLote } from "./actions";

export const metadata: Metadata = { title: "Fila de receitas" };

const ORIGEM: Record<string, string> = { usuario: "Formulário", camera: "Câmera", livro: "Livro" };

export default async function FilaReceitas({ searchParams }: PageProps<"/admin/receitas">) {
  const sp = await searchParams;
  const loteTxt = typeof sp.lote === "string" ? sp.lote : "";
  const lote = /^\d{1,9}$/.test(loteTxt) ? Number(loteTxt) : null;
  const ordem = sp.ordem === "recentes" ? "recentes" : "incertezas";
  const { itens, semIncertos } = await filaReceitas({ lote, ordem });
  const msg = mensagemPainel(sp);

  return (
    <>
      <h1>Fila de receitas</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      <form className="filtros-painel" method="get">
        <label>Lote <input name="lote" className="entrada" inputMode="numeric" defaultValue={lote ?? ""} size={8} /></label>
        <label>Ordem
          <select name="ordem" className="entrada" defaultValue={ordem}>
            <option value="incertezas">Menos incertezas primeiro</option>
            <option value="recentes">Mais recentes primeiro</option>
          </select>
        </label>
        <button className="btn btn-sec">Filtrar</button>
      </form>
      <ConfirmarLote quantidade={semIncertos} acao={aprovarLote.bind(null, lote)} />
      {itens.length ? (
        <div className="tabela-rolagem">
          <table className="tabela">
            <caption className="sr-only">Receitas aguardando revisão</caption>
            <thead><tr><th>Receita</th><th>Autor</th><th>Origem</th><th>Incertezas</th><th>Tipo</th><th>Enviada em</th></tr></thead>
            <tbody>
              {itens.map((r) => (
                <tr key={r.id}>
                  <td><Link className="link" href={`/admin/receitas/${r.id}`}>{r.titulo}</Link>{r.lote != null && <small className="meta"> · lote {r.lote}</small>}</td>
                  <td>{r.autor}</td>
                  <td>{ORIGEM[r.origem] ?? r.origem}</td>
                  <td>{r.incertos ? <span className="selo selo-rejeitada">{r.incertos}</span> : "—"}</td>
                  <td>{r.edicao ? "Edição" : "Nova"}</td>
                  <td>{new Date(r.criadoEm).toLocaleDateString("pt-BR")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="meta">Nenhuma receita aguardando revisão.</p>}
    </>
  );
}
