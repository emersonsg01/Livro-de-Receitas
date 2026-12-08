import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bibliotecas nativas da leitura de imagens/PDF (câmera): carregadas pelo Node, sem empacotar.
  serverExternalPackages: ["sharp", "pdfjs-dist", "@napi-rs/canvas", "heic-convert"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
