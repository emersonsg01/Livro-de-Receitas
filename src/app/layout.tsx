import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { Cabecalho, type UsuarioCabecalho } from "@/components/Cabecalho";
import { Assinatura } from "@/components/Assinatura";
import { ProvedorTema } from "@/components/tema/ProvedorTema";
import { SCRIPT_TEMA } from "@/lib/tema/script-tema";
import { CHAVE_APARENCIA, CHAVE_TEMA, normalizarAparencia, normalizarTema } from "@/lib/tema/tema";
import { criarClienteServidor } from "@/lib/supabase/server";
import { lerEstadoUsuario } from "@/lib/estado-usuario";
import { salvarPreferenciasTema } from "@/app/perfil/actions";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: { default: "Livro de Receitas", template: "%s · Livro de Receitas" },
  description: "Receitas do mundo todo, e as versões do mesmo prato pelo planeta.",
  authors: [{ name: "Tesseract Studio / Emerson de Souza Gonçalves", url: "https://portifolio-henna-omega.vercel.app/" }],
  other: { author: "Tesseract Studio / Emerson de Souza Gonçalves" },
  appleWebApp: { capable: true, title: "Receitas", statusBarStyle: "default" },
};

// Cor da barra do navegador/app instalado: --primary do tema Terracota (claro) e --bg do escuro.
export const viewport: Viewport = {
  width: "device-width", initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#A84B29" }, { media: "(prefers-color-scheme: dark)", color: "#17120F" }],
};

function iniciais(nome?: string | null, sobrenome?: string | null, email?: string | null) {
  const n = (nome?.trim()[0] ?? email?.[0] ?? "?") + (sobrenome?.trim()[0] ?? "");
  return n.toUpperCase();
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [jar, supabase] = await Promise.all([cookies(), criarClienteServidor()]);
  const { usuario, perfil } = await lerEstadoUsuario(supabase);

  const doPerfil = Boolean(perfil);
  const tema = perfil ? normalizarTema(perfil.tema) : normalizarTema(jar.get(CHAVE_TEMA)?.value);
  const aparencia = perfil ? normalizarAparencia(perfil.aparencia) : normalizarAparencia(jar.get(CHAVE_APARENCIA)?.value);
  const modoServidor = aparencia === "escuro" ? "escuro" : "claro";
  const cabecalho: UsuarioCabecalho = usuario
    ? { iniciais: iniciais(perfil?.nome, perfil?.sobrenome, usuario.email), ehModerador: perfil?.papel === "admin" || perfil?.papel === "moderador" }
    : null;

  return (
    <html
      lang="pt-BR"
      data-tema={tema}
      data-modo={modoServidor}
      data-aparencia={aparencia}
      data-fonte={doPerfil ? "perfil" : "navegador"}
      className={`${inter.variable} ${fraunces.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body>
        <ProvedorTema temaInicial={tema} aparenciaInicial={aparencia} doPerfil={doPerfil} aoMudar={usuario ? salvarPreferenciasTema : undefined}>
          <div className="app">
            <Cabecalho usuario={cabecalho} />
            <main className="conteudo">{children}</main>
            <Assinatura />
          </div>
        </ProvedorTema>
      </body>
    </html>
  );
}
