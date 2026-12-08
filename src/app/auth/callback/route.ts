import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";
import { caminhoSeguro } from "@/lib/caminho-seguro";

/** Destino dos links de e-mail (confirmação, recuperação) e do login social (OAuth). */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const volta = caminhoSeguro(url.searchParams.get("volta"));
  const recuperacao = url.searchParams.get("tipo") === "recuperacao";

  if (!code) return NextResponse.redirect(new URL("/entrar?erro=link", request.url));

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/entrar?erro=link", request.url));

  const resposta = NextResponse.redirect(new URL(volta, request.url));
  if (recuperacao) {
    // Permite criar nova senha sem a atual por 15 minutos (veio do link de recuperação).
    resposta.cookies.set("lr-recuperacao", "1", { httpOnly: true, sameSite: "lax", maxAge: 900, path: "/" });
  }
  return resposta;
}
