"use client";

import { useActionState } from "react";

export function MotivoRejeicao({ acao }: { acao: (estado: { erro?: string }, form: FormData) => Promise<{ erro?: string }> }) {
  const [estado, despachar, enviando] = useActionState(acao, {});
  return (
    <form action={despachar} className="form-recusa" noValidate>
      <label className="campo-rotulo" htmlFor="motivo">Motivo da recusa</label>
      <textarea id="motivo" name="motivo" className="entrada" rows={2} maxLength={500} aria-describedby={estado.erro ? "erro-motivo" : undefined} />
      {estado.erro && <p className="erro" id="erro-motivo" role="alert">{estado.erro}</p>}
      <button className="btn btn-sec" disabled={enviando}>Recusar</button>
    </form>
  );
}
