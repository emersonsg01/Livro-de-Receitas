"use client";

import Link from "next/link";
import { useActionState } from "react";
import { cadastrarComEmail } from "./actions";
import type { EstadoForm } from "@/app/entrar/actions";

export function FormCadastro() {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(cadastrarComEmail, {});
  if (estado.ok) {
    return (
      <div role="status">
        <p className="sucesso" style={{ fontSize: 16 }}>{estado.ok}</p>
        <p className="meta">Abra o e-mail e clique no link para ativar sua conta. Depois é só completar seu perfil.</p>
      </div>
    );
  }
  return (
    <form action={acao} noValidate>
      <label className="campo-rotulo" htmlFor="email">E-mail</label>
      <input id="email" name="email" type="email" className="entrada" autoComplete="email" required />
      <label className="campo-rotulo" htmlFor="senha">Senha</label>
      <input id="senha" name="senha" type="password" className="entrada" autoComplete="new-password" minLength={8} required aria-describedby="dica-senha" />
      <p id="dica-senha" className="meta" style={{ marginTop: ".3rem" }}>Mínimo de 8 caracteres.</p>
      <label className="caixa">
        <input type="checkbox" name="aceite" />
        <span>Li e aceito os Termos de Uso e a Política de Privacidade (<Link className="link" href="/termos" target="_blank">termos</Link> · <Link className="link" href="/privacidade" target="_blank">privacidade</Link>).</span>
      </label>
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="btn btn-primario btn-bloco" style={{ marginTop: "1.1rem" }} disabled={enviando}>Criar conta</button>
      <p className="meta" style={{ marginTop: "1rem", textAlign: "center" }}>Já tem conta? <Link className="link" href="/entrar">Entrar</Link></p>
    </form>
  );
}
