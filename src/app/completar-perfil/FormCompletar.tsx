"use client";

import Link from "next/link";
import { useActionState } from "react";
import { salvarPerfil } from "./actions";
import type { EstadoForm } from "@/app/entrar/actions";

export function FormCompletar({ precisaAceite, children }: { precisaAceite: boolean; children: React.ReactNode }) {
  const [estado, acao, enviando] = useActionState<EstadoForm, FormData>(salvarPerfil, {});
  return (
    <form action={acao} noValidate>
      {children}
      {precisaAceite && (
        <>
          <input type="hidden" name="precisaAceite" value="1" />
          <label className="caixa">
            <input type="checkbox" name="aceite" />
            <span>Li e aceito os Termos de Uso e a Política de Privacidade (<Link className="link" href="/termos" target="_blank">termos</Link> · <Link className="link" href="/privacidade" target="_blank">privacidade</Link>).</span>
          </label>
        </>
      )}
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button className="btn btn-primario btn-bloco" style={{ marginTop: "1.2rem" }} disabled={enviando}>Salvar e continuar</button>
    </form>
  );
}
