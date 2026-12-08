"use client";

import { useActionState } from "react";
import { salvarDadosPerfil } from "./actions";
import type { EstadoForm } from "@/app/entrar/actions";

export function FormDados({ children }: { children: React.ReactNode }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(salvarDadosPerfil, {});
  return (
    <form action={acao} noValidate>
      {children}
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado.ok && <p className="sucesso" role="status">{estado.ok}</p>}
      <button className="btn btn-primario" style={{ marginTop: "1.1rem" }} disabled={enviando}>Salvar dados</button>
    </form>
  );
}
