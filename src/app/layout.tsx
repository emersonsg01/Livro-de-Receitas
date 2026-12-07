import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { Cabecalho } from "@/components/Cabecalho";
import { Assinatura } from "@/components/Assinatura";
import { ProvedorTema } from "@/components/tema/ProvedorTema";
import { SCRIPT_TEMA } from "@/lib/tema/script-tema";
import { CHAVE_APARENCIA, CHAVE_TEMA, normalizarAparencia, normalizarTema } from "@/lib/tema/tema";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Livro de Receitas", template: "%s · Livro de Receitas" },
  description: "Receitas do mundo todo, e as versões do mesmo prato pelo planeta.",
  authors: [{ name: "Tesseract Studio / Emerson de Souza Gonçalves", url: "https://portifolio-henna-omega.vercel.app/" }],
  other: { author: "Tesseract Studio / Emerson de Souza Gonçalves" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const jar = await cookies();
  const tema = normalizarTema(jar.get(CHAVE_TEMA)?.value);
  const aparencia = normalizarAparencia(jar.get(CHAVE_APARENCIA)?.value);
  const modoServidor = aparencia === "escuro" ? "escuro" : "claro";

  return (
    <html lang="pt-BR" data-tema={tema} data-modo={modoServidor} className={`${inter.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
        <ProvedorTema temaInicial={tema} aparenciaInicial={aparencia}>
          <div className="app">
            <Cabecalho usuario={null} />
            <main className="conteudo">{children}</main>
            <Assinatura />
          </div>
        </ProvedorTema>
      </body>
    </html>
  );
}
