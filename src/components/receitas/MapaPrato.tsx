import Link from "next/link";
import { Country } from "country-state-city";
import { projetar, type Pino } from "@/lib/receitas/mapa";

/** Pontos discretos de todos os países do catálogo: desenham o contorno do mundo sem depender de mapas externos. */
const PONTOS_FUNDO = Country.getAllCountries()
  .map((c) => projetar(Number(c.latitude), Number(c.longitude)))
  .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

export function coordenadasDoPais(codigo: string) {
  const c = Country.getCountryByCode(codigo);
  if (!c) return null;
  const lat = Number(c.latitude), lng = Number(c.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function MapaPrato({ pinos, nomesPaises }: { pinos: Pino[]; nomesPaises: Record<string, string> }) {
  return (
    <section className="mapa" aria-label="Mapa das variações">
      <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {[25, 50, 75].map((x) => <line key={`v${x}`} className="grade-mapa" x1={x} y1={0} x2={x} y2={50} />)}
        {[12.5, 25, 37.5].map((y) => <line key={`h${y}`} className="grade-mapa" x1={0} y1={y} x2={100} y2={y} />)}
        {PONTOS_FUNDO.map((p, i) => <circle key={i} className="terra" cx={p.x} cy={p.y / 2} r={0.7} />)}
      </svg>
      {pinos.map((p, i) => (
        <Link key={p.slug} href={`/receitas/${p.slug}`} className="pino"
          style={{ left: `${p.x}%`, top: `${p.y}%`, animationDelay: `${0.1 * (i + 1)}s` }}
          aria-label={`${p.titulo} — ${nomesPaises[p.paisCodigo] ?? p.paisCodigo}`}
          title={`${p.titulo} — ${nomesPaises[p.paisCodigo] ?? p.paisCodigo}`}>
          <span aria-hidden="true">{p.bandeira || "📍"}</span>
        </Link>
      ))}
    </section>
  );
}
