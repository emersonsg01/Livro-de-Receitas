"use client";

import { useTema } from "./ProvedorTema";

export function BotaoModo() {
  const { modo, setAparencia } = useTema();
  return (
    <button
      type="button"
      className="modo-btn"
      aria-label="Alternar modo claro/escuro"
      title="Modo claro / escuro"
      onClick={(e) => setAparencia(modo === "escuro" ? "claro" : "escuro", { x: e.clientX, y: e.clientY })}
    >
      <span className="bola" aria-hidden="true">
        <span className="icone-sol">☀️</span>
        <span className="icone-lua">🌙</span>
      </span>
    </button>
  );
}
