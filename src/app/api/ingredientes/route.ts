import { NextResponse, type NextRequest } from "next/server";
import { criarClienteServidor } from "@/lib/supabase/server";

export type Sugestao = { id: number; nome: string; casou: string };

/** GET /api/ingredientes?q=aipim → sugestões (reconhece sinônimos). */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 40) return NextResponse.json({ sugestoes: [] });
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("sugerir_ingredientes", { q, limite: 8 });
  if (error) return NextResponse.json({ sugestoes: [] }, { status: 500 });
  return NextResponse.json({ sugestoes: (data ?? []) as Sugestao[] }, { headers: { "Cache-Control": "public, max-age=300" } });
}
