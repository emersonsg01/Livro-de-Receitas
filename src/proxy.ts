import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { destinoPortao } from "@/lib/portoes";
import { lerEstadoUsuario } from "@/lib/estado-usuario";
import type { Database } from "@/lib/supabase/tipos";

export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista, headers) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => resposta.headers.set(k, v));
      },
    },
  });

  const { estado } = await lerEstadoUsuario(supabase);
  const destino = destinoPortao(estado, request.nextUrl.pathname);
  if (!destino) return resposta;

  const redirecionar = NextResponse.redirect(new URL(destino, request.url));
  resposta.cookies.getAll().forEach((c) => redirecionar.cookies.set(c));
  return redirecionar;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|webmanifest)$).*)"],
};
