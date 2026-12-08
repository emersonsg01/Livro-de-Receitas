"use client";

import { useActionState } from "react";
import { trocarSenha } from "@/app/trocar-senha/actions";
import type { EstadoForm } from "@/app/entrar/actions";

export function FormSenha({ origem, pedirAtual }: { origem: "obrigatoria" | "perfil"; pedirAtual: boolean }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(trocarSenha, {});
  return (
    <form action={acao} noValidate>
      <input type="hidden" name="origem" value={origem} />
      {pedirAtual && (
        <>
          <label className="campo-rotulo" htmlFor="senhaAtual">Senha atual</label>
          <input id="senhaAtual" name="senhaAtual" type="password" className="entrada" autoComplete="current-password" required />
        </>
      )}
      <label className="campo-rotulo" htmlFor="novaSenha">Nova senha</label>
      <input id="novaSenha" name="novaSenha" type="password" className="entrada" autoComplete="new-password" minLength={8} required />
      <label className="campo-rotulo" htmlFor="confirmacao">Confirme a nova senha</label>
      <input id="confirmacao" name="confirmacao" type="password" className="entrada" autoComplete="new-password" minLength={8} required />
      <p className="meta" style={{ marginTop: ".3rem" }}>Mínimo de 8 caracteres.</p>
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado.ok && <p className="sucesso" role="status">{estado.ok}</p>}
      <button className="btn btn-primario" style={{ marginTop: "1.1rem" }} disabled={enviando}>Salvar nova senha</button>
    </form>
  );
}
