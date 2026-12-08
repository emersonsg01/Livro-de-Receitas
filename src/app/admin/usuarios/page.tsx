import type { Metadata } from "next";
import { exigirEstado } from "@/lib/exigir-estado";
import { mensagemPainel } from "@/lib/moderacao/mensagens";
import { AvisoPainel } from "@/components/admin/AvisoPainel";
import { definirUsuario } from "./actions";

export const metadata: Metadata = { title: "Usuários" };

const PAPEL = { usuario: "Usuário", moderador: "Moderador", admin: "Admin" } as const;

export default async function Usuarios({ searchParams }: PageProps<"/admin/usuarios">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 120) : "";
  const { supabase, estado, usuario } = await exigirEstado("/admin/usuarios");
  const ehAdmin = estado.logado && estado.papel === "admin";
  const { data } = await supabase.rpc("listar_usuarios", { q: q || undefined, limite: 100 });
  const msg = mensagemPainel(sp);

  return (
    <>
      <h1>Usuários</h1>
      <span className="onda" />
      <AvisoPainel {...msg} />
      {!ehAdmin && <p className="meta">Só o administrador muda papéis e bloqueios.</p>}
      <form className="filtros-painel" method="get" role="search">
        <label>Buscar por nome ou e-mail <input name="q" className="entrada" defaultValue={q} /></label>
        <button className="btn btn-sec">Buscar</button>
      </form>
      <div className="tabela-rolagem">
        <table className="tabela">
          <caption className="sr-only">Usuários cadastrados</caption>
          <thead><tr><th>Nome</th><th>E-mail</th><th>Papel</th><th>Envios</th><th>Situação</th>{ehAdmin && <th><span className="sr-only">Ações</span></th>}</tr></thead>
          <tbody>
            {(data ?? []).map((u) => {
              const proprio = u.user_id === usuario?.id;
              const papelAlvo = u.papel === "moderador" ? "usuario" : "moderador";
              return (
                <tr key={u.user_id}>
                  <td>{[u.nome, u.sobrenome].filter(Boolean).join(" ") || "—"}</td>
                  <td>{u.email}</td>
                  <td>{PAPEL[u.papel]}</td>
                  <td>{u.envios}</td>
                  <td>{u.bloqueado ? <span className="selo selo-rejeitada">Bloqueado</span> : "Ativo"}</td>
                  {ehAdmin && (
                    <td className="acoes-usuario">
                      {!proprio && u.papel !== "admin" && (
                        <>
                          <form action={definirUsuario.bind(null, u.user_id, papelAlvo, u.bloqueado, q)}>
                            <button className="btn btn-sec">{papelAlvo === "moderador" ? "Tornar moderador" : "Tornar usuário"}</button>
                          </form>
                          <form action={definirUsuario.bind(null, u.user_id, u.papel === "moderador" ? "moderador" : "usuario", !u.bloqueado, q)}>
                            <button className="btn btn-sec">{u.bloqueado ? "Desbloquear" : "Bloquear"}</button>
                          </form>
                        </>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
