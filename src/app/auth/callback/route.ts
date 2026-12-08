import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";
import { caminhoSeguro } from "@/lib/caminho-seguro";

/** Destino do login social (OAuth, PKCE). Links de e-mail usam /auth/confirm. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const volta = caminhoSeguro(url.searchParams.get("volta"));

  if (!code) return NextResponse.redirect(new URL("/entrar?erro=link", request.url));

  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/entrar?erro=link", request.url));

  return NextResponse.redirect(new URL(volta, request.url));
}
