"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  CHAVE_APARENCIA, CHAVE_TEMA, normalizarAparencia, normalizarTema, resolverModo,
  type Aparencia, type Modo, type Tema,
} from "@/lib/tema/tema";

type Preferencias = { tema: Tema; aparencia: Aparencia };
type ValorTema = Preferencias & {
  modo: Modo;
  setTema(t: Tema, origem?: PontoClique): void;
  setAparencia(a: Aparencia, origem?: PontoClique): void;
};
export type PontoClique = { x: number; y: number };

const ContextoTema = createContext<ValorTema | null>(null);

function gravar(chave: string, valor: string) {
  try { localStorage.setItem(chave, valor); } catch { /* modo privado */ }
  document.cookie = `${chave}=${encodeURIComponent(valor)}; path=/; max-age=31536000; samesite=lax`;
}

function lerLocal(chave: string): string | null {
  try { return localStorage.getItem(chave); } catch { return null; }
}

const CONSULTA_ESCURO = "(prefers-color-scheme: dark)";
function assinarSistema(avisar: () => void) {
  const mq = matchMedia(CONSULTA_ESCURO);
  mq.addEventListener("change", avisar);
  return () => mq.removeEventListener("change", avisar);
}

/** Aplica a mudança com a transição circular, se o navegador suportar e o usuário não pediu menos movimento. */
function comTransicao(mudar: () => void, origem?: PontoClique) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduzido || !origem) { mudar(); return; }
  const { x, y } = origem;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const t = doc.startViewTransition(mudar);
  t.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 650, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" },
    );
  }).catch(() => {});
}

export function ProvedorTema({
  children, temaInicial, aparenciaInicial, aoMudar, doPerfil = false,
}: {
  children: React.ReactNode;
  temaInicial: Tema;
  aparenciaInicial: Aparencia;
  aoMudar?: (p: Preferencias) => void;
  /** true quando as preferências vieram do perfil do usuário logado (prevalecem sobre o navegador). */
  doPerfil?: boolean;
}) {
  const [tema, setTemaEstado] = useState<Tema>(temaInicial);
  const [aparencia, setAparenciaEstado] = useState<Aparencia>(aparenciaInicial);
  const sistemaEscuro = useSyncExternalStore(assinarSistema, () => matchMedia(CONSULTA_ESCURO).matches, () => false);
  const aoMudarRef = useRef(aoMudar);
  useEffect(() => { aoMudarRef.current = aoMudar; }, [aoMudar]);

  // Sincroniza com o que o script do <head> já aplicou (localStorage pode diferir do cookie).
  // Sincroniza com o localStorage só depois da hidratação: lê-lo no render inicial
  // faria o HTML do servidor (cookie) divergir do cliente.
  useEffect(() => {
    if (doPerfil) {
      gravar(CHAVE_TEMA, temaInicial);
      gravar(CHAVE_APARENCIA, aparenciaInicial);
      return;
    }
    const t = lerLocal(CHAVE_TEMA);
    const a = lerLocal(CHAVE_APARENCIA);
    /* eslint-disable react-hooks/set-state-in-effect -- sincronização única pós-hidratação */
    if (t) setTemaEstado(normalizarTema(t));
    if (a) setAparenciaEstado(normalizarAparencia(a));
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modo = resolverModo(aparencia, sistemaEscuro);

  useEffect(() => {
    const h = document.documentElement;
    h.dataset.tema = tema;
    h.dataset.modo = modo;
  }, [tema, modo]);

  const setTema = useCallback((t: Tema, origem?: PontoClique) => {
    comTransicao(() => {
      document.documentElement.dataset.tema = t;
      setTemaEstado(t);
    }, origem);
    gravar(CHAVE_TEMA, t);
    aoMudarRef.current?.({ tema: t, aparencia });
  }, [aparencia]);

  const setAparencia = useCallback((a: Aparencia, origem?: PontoClique) => {
    comTransicao(() => {
      document.documentElement.dataset.modo = resolverModo(a, matchMedia(CONSULTA_ESCURO).matches);
      setAparenciaEstado(a);
    }, origem);
    gravar(CHAVE_APARENCIA, a);
    aoMudarRef.current?.({ tema, aparencia: a });
  }, [tema]);

  const valor = useMemo(() => ({ tema, aparencia, modo, setTema, setAparencia }), [tema, aparencia, modo, setTema, setAparencia]);
  return <ContextoTema.Provider value={valor}>{children}</ContextoTema.Provider>;
}

export function useTema(): ValorTema {
  const v = useContext(ContextoTema);
  if (!v) throw new Error("useTema precisa estar dentro de <ProvedorTema>");
  return v;
}
