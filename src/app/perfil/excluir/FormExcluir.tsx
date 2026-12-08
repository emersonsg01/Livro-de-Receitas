"use client";

import { useActionState } from "react";
import { excluirMinhaConta } from "./actions";
import type { EstadoForm } from "@/app/entrar/actions";

export function FormExcluir() {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(excluirMinhaConta, {});
  return (
    <form action={acao} noValidate>
      <label className="campo-rotulo" htmlFor="confirmacao">Para confirmar, digite EXCLUIR</label>
      <input id="confirmacao" name="confirmacao" className="entrada" autoComplete="off" autoCapitalize="characters" spellCheck={false} required />
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="btn btn-sec" style={{ marginTop: "1.1rem" }} disabled={enviando}>
        {enviando ? "Excluindo…" : "Excluir minha conta para sempre"}
      </button>
    </form>
  );
}
