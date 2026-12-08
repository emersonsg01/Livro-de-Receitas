"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { entrarComEmail, recuperarSenha, type EstadoForm } from "./actions";

export function FormEntrar({ volta }: { volta: string }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(entrarComEmail, {});
  const [rec, acaoRec, enviandoRec] = useActionState<EstadoForm, FormData>(recuperarSenha, {});
  const [esqueci, setEsqueci] = useState(false);

  if (esqueci) {
    return (
      <form action={acaoRec} noValidate>
        <label className="campo-rotulo" htmlFor="email-rec">E-mail</label>
        <input id="email-rec" name="email" type="email" className="entrada" autoComplete="email" required />
        {rec.erro && <p className="erro" role="alert">{rec.erro}</p>}
        {rec.ok && <p className="sucesso" role="status">{rec.ok}</p>}
        <button className="btn btn-primario btn-bloco" style={{ marginTop: "1.1rem" }} disabled={enviandoRec}>Enviar link</button>
        <p className="meta" style={{ marginTop: "1rem", textAlign: "center" }}>
          <button type="button" className="link" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--primary)", fontWeight: 600 }} onClick={() => setEsqueci(false)}>Voltar para entrar</button>
        </p>
      </form>
    );
  }

  return (
    <form action={acao} noValidate>
      <input type="hidden" name="volta" value={volta} />
      <label className="campo-rotulo" htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" className="entrada" autoComplete="email" required />
      <label className="campo-rotulo" htmlFor="senha">Senha</label>
      <input id="senha" name="senha" type="password" className="entrada" autoComplete="current-password" required />
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="btn btn-primario btn-bloco" style={{ marginTop: "1.1rem" }} disabled={enviando}>Entrar</button>
      <p className="meta" style={{ marginTop: "1rem", display: "flex", justifyContent: "space-between" }}>
        <button type="button" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--primary)", fontWeight: 600, padding: 0, font: "inherit" }} onClick={() => setEsqueci(true)}>Esqueci minha senha</button>
        <Link className="link" href="/cadastro">Criar conta</Link>
      </p>
    </form>
  );
}
