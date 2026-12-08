"use client";

import { useEffect } from "react";

/**
 * Faz os elementos com [data-revela] aparecerem ao rolar. Só age com JS e sem
 * prefers-reduced-motion: sem isso, tudo já está visível.
 */
export function AtivarRevela() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const els = [...document.querySelectorAll<HTMLElement>("[data-revela]")];
    const obs = new IntersectionObserver((entradas) => {
      for (const e of entradas) if (e.isIntersecting) { e.target.classList.add("visivel"); obs.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight) continue; // já na tela: não esconde
      el.classList.add("revela");
      obs.observe(el);
    }
    return () => obs.disconnect();
  }, []);
  return null;
}
