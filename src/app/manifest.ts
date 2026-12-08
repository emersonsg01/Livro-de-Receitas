import type { MetadataRoute } from "next";

/** Manifesto do app instalável (PWA). Sem service worker: o uso offline está fora da v1. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Livro de Receitas",
    short_name: "Receitas",
    description: "Receitas do mundo todo, buscando pelos ingredientes que você tem em casa.",
    lang: "pt-BR",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Cores do tema Terracota (claro): --bg e --primary.
    background_color: "#F5EDE1",
    theme_color: "#A84B29",
    categories: ["food", "lifestyle"],
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
