"use client";

import { useEffect, useRef, useState } from "react";
import { APARENCIAS, INFO_TEMAS, TEMAS, type Aparencia } from "@/lib/tema/tema";
import { useTema } from "./ProvedorTema";

const ROTULO_APARENCIA: Record<Aparencia, string> = { claro: "☀️ Claro", escuro: "🌙 Escuro", auto: "🖥️ Auto" };

/** Lista de temas + segmento de aparência. Usado no menu do cabeçalho e na página de perfil. */
export function OpcoesTema() {
  const { tema, aparencia, setTema, setAparencia } = useTema();
  return (
    <>
      <h5>Tema</h5>
      <div role="radiogroup" aria-label="Tema">
        {TEMAS.map((t) => {
          const info = INFO_TEMAS[t];
          return (
            <button
              key={t}
              type="button"
              role="menuitemradio"
              aria-checked={tema === t}
              className="tema-op"
              onClick={(e) => setTema(t, { x: e.clientX, y: e.clientY })}
            >
              <span className="cores" aria-hidden="true">
                {info.amostras.map((c) => <i key={c} style={{ background: c }} />)}
              </span>
              <span><b>{info.nome}</b><small>{info.descricao}</small></span>
            </button>
          );
        })}
      </div>
      <hr />
      <h5>Aparência</h5>
      <div className="segmento" role="radiogroup" aria-label="Aparência">
        {APARENCIAS.map((a) => (
          <button
            key={a}
            type="button"
            role="menuitemradio"
            aria-checked={aparencia === a}
            onClick={(e) => setAparencia(a, { x: e.clientX, y: e.clientY })}
          >
            {ROTULO_APARENCIA[a]}
          </button>
        ))}
      </div>
    </>
  );
}

export function SeletorTema() {
  const [aberto, setAberto] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setAberto(false); };
    document.addEventListener("click", fora);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("click", fora); document.removeEventListener("keydown", esc); };
  }, [aberto]);

  return (
    <div className="tema-wrap" ref={ref}>
      <button
        type="button"
        className="tema-btn"
        aria-label="Escolher tema"
        aria-haspopup="menu"
        aria-expanded={aberto}
        title="Tema"
        onClick={() => setAberto((v) => !v)}
      >
        <span className="amostra" />
      </button>
      <div className={`tema-menu${aberto ? " aberto" : ""}`} role="menu" aria-label="Tema e aparência" inert={!aberto}>
        <OpcoesTema />
      </div>
    </div>
  );
}
