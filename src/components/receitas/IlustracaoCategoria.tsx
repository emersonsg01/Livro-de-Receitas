import type { ReactNode } from "react";
import { ROTULO_CATEGORIA, type Categoria } from "@/lib/receitas/tipos";

// Ilustração padrão para receitas e pratos sem foto. Um "adesivo": disco claro
// (--surface) com traço em --text e preenchimentos nas cores do tema, legível
// sobre os fundos .f1–.f6. Só tokens; nenhuma cor literal.
const T = "var(--text)";
const P = "var(--primary)";
const A = "var(--accent)";
const S = "var(--secondary)";
const traco = { stroke: T, strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const DESENHOS: Record<Categoria, ReactNode> = {
  // folhas de salada numa tigela
  entrada: (
    <>
      <path d="M22 30c-2-7 3-12 8-10 1-5 9-6 11 0 5-1 8 5 5 10" fill={S} {...traco} />
      <path d="M14 32h36c0 9-8 16-18 16s-18-7-18-16z" fill={A} {...traco} />
    </>
  ),
  // prato com garfo e faca
  prato_principal: (
    <>
      <circle cx="32" cy="34" r="13" fill={P} {...traco} />
      <circle cx="32" cy="34" r="7" fill="none" {...traco} />
      <path d="M13 20v9m-3-9v5a3 3 0 0 0 6 0v-5M13 29v19M51 20c-3 3-3 10 0 12v16" fill="none" {...traco} />
    </>
  ),
  // cumbuca de arroz com grãos
  acompanhamento: (
    <>
      <path d="M18 31c0-7 6-11 14-11s14 4 14 11" fill={S} {...traco} />
      <path d="M12 31h40c0 10-9 17-20 17s-20-7-20-17z" fill={P} {...traco} />
      <path d="M26 26l2-1m6 1l2 1m-6-5l1 1" fill="none" {...traco} />
    </>
  ),
  // fatia de bolo com cereja
  sobremesa: (
    <>
      <path d="M14 46V32l34-10v24z" fill={A} {...traco} />
      <path d="M14 38l34-8" fill="none" {...traco} />
      <circle cx="40" cy="18" r="4" fill={P} {...traco} />
      <path d="M40 14c1-3 3-4 5-4" fill="none" {...traco} />
    </>
  ),
  // copo com canudo
  bebida: (
    <>
      <path d="M20 22h24l-3 26H23z" fill={S} {...traco} />
      <path d="M21 30h22" fill="none" {...traco} />
      <path d="M36 22l4-12h6" fill="none" {...traco} />
      <circle cx="28" cy="37" r="2" fill={A} {...traco} />
    </>
  ),
  // pão de forma com cortes
  pao: (
    <>
      <path d="M12 42c0-12 9-20 20-20s20 8 20 20z" fill={A} {...traco} />
      <path d="M24 30l3 5m5-7l3 5m5-3l2 4" fill="none" {...traco} />
    </>
  ),
  // molheira com gota
  molho: (
    <>
      <path d="M14 30h30c0 9-6 16-15 16s-15-7-15-16z" fill={P} {...traco} />
      <path d="M44 32c4 0 8-2 9-5" fill="none" {...traco} />
      <path d="M30 14c3 4 5 7 5 9a5 5 0 0 1-10 0c0-2 2-5 5-9z" fill={S} {...traco} />
    </>
  ),
  // sanduíche em camadas
  lanche: (
    <>
      <path d="M14 28c0-6 8-10 18-10s18 4 18 10z" fill={A} {...traco} />
      <path d="M13 33c4-3 7 1 10-1s7 2 10 0 7 1 10-1 5 0 8 2" fill="none" {...traco} />
      <rect x="14" y="36" width="36" height="5" rx="2" fill={P} {...traco} />
      <path d="M14 44h36" fill="none" {...traco} />
    </>
  ),
  // tigela de sopa fumegante
  sopa: (
    <>
      <path d="M12 32h40c0 9-9 16-20 16s-20-7-20-16z" fill={S} {...traco} />
      <path d="M24 26c-2-3 2-5 0-8m8 8c-2-3 2-5 0-8m8 8c-2-3 2-5 0-8" fill="none" {...traco} />
      <path d="M20 52h24" fill="none" {...traco} />
    </>
  ),
};

export function IlustracaoCategoria({ categoria, titulo }: { categoria: Categoria; titulo?: string }) {
  const rotulo = titulo ? `Ilustração de ${ROTULO_CATEGORIA[categoria].toLowerCase()}: ${titulo}` : undefined;
  return (
    <svg
      className="ilustracao"
      viewBox="0 0 64 64"
      width="1em"
      height="1em"
      {...(rotulo ? { role: "img", "aria-label": rotulo } : { "aria-hidden": true })}
    >
      <circle cx="32" cy="32" r="30" fill="var(--surface)" />
      {DESENHOS[categoria]}
    </svg>
  );
}
