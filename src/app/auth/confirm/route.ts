import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { criarClienteServidor } from "@/lib/supabase/server";

const TIPOS: EmailOtpType[] = ["email", "signup", "recovery", "invite", "email_change", "magiclink"];

/**
 * Destino dos links de e-mail (confirmação e recuperação). Usa token_hash + verifyOtp,
 * então o link funciona em qualquer navegador — não depende do cookie PKCE de quem pediu.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const tipo = url.searchParams.get("type") as EmailOtpType | null;
  if (!tokenHash || !tipo || !TIPOS.includes(tipo)) {
    return NextResponse.redirect(new URL("/entrar?erro=link", request.url));
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
  if (error) return NextResponse.redirect(new URL("/entrar?erro=link", request.url));
  // Os portões levam a completar perfil ou à troca obrigatória, se for o caso.
  return NextResponse.redirect(new URL(tipo === "recovery" ? "/trocar-senha" : "/", request.url));
}
