"use client";

import { useRef, useState } from "react";

/** Mesclar este ingrediente em outro (o outro fica), com confirmação. */
export function ConfirmarMescla({ nome, usos, acao }: { nome: string; usos: number; acao: (form: FormData) => Promise<void> }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [manter, setManter] = useState("");
  return (
    <form ref={form} action={acao} className="cartao linho form-ingrediente">
      <label className="campo-rotulo" htmlFor="manter">Mesclar em</label>
      <input id="manter" name="manter" className="entrada" list="nomes-ingredientes" value={manter} onChange={(e) => setManter(e.target.value)} placeholder="ingrediente que fica" />
      <p className="meta">As receitas que usam “{nome}” passam a usar o outro, e “{nome}” vira sinônimo dele.</p>
      <button type="button" className="btn btn-sec" disabled={!manter.trim()} onClick={() => dialogo.current?.showModal()}>Mesclar</button>
      <dialog ref={dialogo} className="dialogo cartao" aria-labelledby="tit-mescla">
        <h2 id="tit-mescla">Mesclar “{nome}” em “{manter}”?</h2>
        <p>{usos} {usos === 1 ? "receita passa" : "receitas passam"} a usar “{manter}”. Não dá para desfazer.</p>
        <div className="acoes-dialogo">
          <button type="button" className="btn btn-sec" onClick={() => dialogo.current?.close()}>Cancelar</button>
          <button type="button" className="btn btn-primario" onClick={() => { dialogo.current?.close(); form.current?.requestSubmit(); }}>Confirmar</button>
        </div>
      </dialog>
    </form>
  );
}
