export function AvisoPainel({ ok, erro }: { ok?: string; erro?: string }) {
  return (
    <>
      {ok && <p className="aviso-ok" role="status">{ok}</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
    </>
  );
}
