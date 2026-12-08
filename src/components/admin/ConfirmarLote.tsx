"use client";

import { useRef } from "react";

/** Botão de aprovação em lote com confirmação que mostra a quantidade. */
export function ConfirmarLote({ quantidade, acao }: { quantidade: number; acao: () => Promise<void> }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  if (!quantidade) return <p className="meta">Nenhuma receita importada sem campos incertos para aprovar em lote.</p>;
  return (
    <>
      <button type="button" className="btn btn-primario" onClick={() => dialogo.current?.showModal()}>
        Aprovar importadas sem campos incertos ({quantidade})
      </button>
      <dialog ref={dialogo} className="dialogo cartao" aria-labelledby="tit-lote">
        <h2 id="tit-lote">Aprovar {quantidade} {quantidade === 1 ? "receita" : "receitas"}?</h2>
        <p>Essa ação publica todas de uma vez. Envios e edições de usuários e receitas com campos incertos continuam na fila individual.</p>
        <form action={acao} className="acoes-dialogo">
          <button type="button" className="btn btn-sec" onClick={() => dialogo.current?.close()}>Cancelar</button>
          <button className="btn btn-primario">Confirmar</button>
        </form>
      </dialog>
    </>
  );
}
