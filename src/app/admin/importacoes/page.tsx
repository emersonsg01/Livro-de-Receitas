import type { Metadata } from "next";
import Link from "next/link";
import { exigirEstado } from "@/lib/exigir-estado";
import { descreverProvedorIA } from "@/lib/ia/cliente";
import { livrosImportacao, lotesImportacao } from "@/lib/moderacao/consultas";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { definirLivro } from "./actions";

export const metadata: Metadata = { title: "Importações" };

const data = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });
const usd = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: v > 0 && v < 0.01 ? 4 : 2 });

export default async function Importacoes({ searchParams }: PageProps<"/admin/importacoes">) {
  const { estado } = await exigirEstado("/admin/importacoes");
  const ehAdmin = estado.logado && estado.papel === "admin";
  const [lotes, livros] = await Promise.all([lotesImportacao(), livrosImportacao()]);
  const msg = mensagemPainel(await searchParams);
  const comErros = lotes.filter((l) => l.erros.length > 0);

  return (
    <>
      <h1>Importações</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      <p className="meta">IA configurada: {descreverProvedorIA()}</p>
      <p className="meta">
        Para importar, ponha as páginas em <code>receitas-escaneadas/&lt;livro&gt;/</code> e rode <code>npm run importar</code> no
        computador do projeto. As receitas entram como pendentes na fila.
      </p>

      <h2>Lotes</h2>
      {lotes.length === 0 ? (
        <p className="meta">Nenhuma importação ainda.</p>
      ) : (
        <div className="tabela-rolagem">
          <table className="tabela">
            <thead>
              <tr>
                <th scope="col">Lote</th><th scope="col">Livro</th><th scope="col">Data</th><th scope="col">Páginas</th>
                <th scope="col">Concluídas</th><th scope="col">Com erro</th><th scope="col">Receitas</th><th scope="col">Custo</th><th scope="col"><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lotes.map((l) => (
                <tr key={l.id}>
                  <td>#{l.id}</td><td>{l.livro}</td><td>{data(l.criadoEm)}</td><td>{l.paginas}</td>
                  <td>{l.concluidas}</td><td>{l.comErro}</td><td>{l.receitas}</td><td>{usd(l.custoUsd)}</td>
                  <td><Link className="link" href={`/admin/receitas?lote=${l.id}`}>Ver receitas<span className="sr-only"> do lote {l.id}</span></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {comErros.length > 0 && (
        <>
          <h2>Páginas com erro</h2>
          <p className="meta">Rode <code>npm run importar</code> de novo para tentar só estas páginas.</p>
          {comErros.map((l) => (
            <section key={l.id} aria-label={`Erros do lote ${l.id}`}>
              <h3 className="campo-rotulo">Lote #{l.id} · {l.livro}</h3>
              <ul className="lista-erros">
                {l.erros.map((e, i) => <li key={i}><b>{e.arquivo}{e.pagina > 1 ? `, p. ${e.pagina}` : ""}</b>: {e.erro}</li>)}
              </ul>
            </section>
          ))}
        </>
      )}

      <h2>Livros</h2>
      <p className="meta">Um livro marcado como “não importar” é ignorado pelo importador. {!ehAdmin && "Só o admin muda essa marcação."}</p>
      {livros.length === 0 ? (
        <p className="meta">Nenhum livro ainda.</p>
      ) : (
        <ul className="lista-livros">
          {livros.map((l) => (
            <li key={l.livro}>
              <span><b>{l.livro}</b> <span className="selo-livro">· {l.bloqueado ? "não importar" : "importando"}</span></span>
              {ehAdmin && (
                <form action={definirLivro.bind(null, l.livro, !l.bloqueado)}>
                  <button className="btn btn-sec">{l.bloqueado ? "Voltar a importar" : "Não importar"}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
