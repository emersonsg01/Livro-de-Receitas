import Link from "next/link";
import { SeletorTema } from "./tema/SeletorTema";
import { BotaoModo } from "./tema/BotaoModo";

export type UsuarioCabecalho = { iniciais: string; ehModerador: boolean } | null;

export function Cabecalho({ usuario }: { usuario: UsuarioCabecalho }) {
  return (
    <header className="topo">
      <Link href="/" className="logo">🍲 Livro de <span>Receitas</span></Link>
      <nav aria-label="Principal">
        <Link href="/explorar">Explorar</Link>
        <Link href="/pratos">Pratos pelo mundo</Link>
        <Link href="/adicionar">Adicionar receita</Link>
        {usuario?.ehModerador && <Link href="/admin">Moderação</Link>}
      </nav>
      <div className="acoes-topo">
        <SeletorTema />
        <BotaoModo />
        {usuario ? (
          <Link href="/perfil" className="avatar" aria-label="Meu perfil">{usuario.iniciais}</Link>
        ) : (
          <Link href="/entrar" className="btn btn-sec" style={{ padding: ".45rem .9rem", fontSize: 14 }}>Entrar</Link>
        )}
      </div>
    </header>
  );
}
