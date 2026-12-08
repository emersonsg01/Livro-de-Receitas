import { NextResponse, type NextRequest } from "next/server";
import { City, State } from "country-state-city";

/**
 * Catálogo offline de estados e cidades.
 * GET /api/locais?pais=BR            → estados
 * GET /api/locais?pais=BR&estado=MG  → cidades
 */
export function GET(request: NextRequest) {
  const pais = request.nextUrl.searchParams.get("pais")?.toUpperCase() ?? "";
  const estado = request.nextUrl.searchParams.get("estado") ?? "";
  if (!/^[A-Z]{2}$/.test(pais)) return NextResponse.json({ erro: "pais inválido" }, { status: 400 });

  const cache = { headers: { "Cache-Control": "public, max-age=86400, immutable" } };
  if (!estado) {
    const estados = State.getStatesOfCountry(pais)
      .map((s) => ({ codigo: s.isoCode, nome: s.name }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));
    return NextResponse.json({ estados }, cache);
  }
  const cidades = [...new Set(City.getCitiesOfState(pais, estado).map((c) => c.name))].sort((a, b) => a.localeCompare(b, "pt"));
  return NextResponse.json({ cidades }, cache);
}
