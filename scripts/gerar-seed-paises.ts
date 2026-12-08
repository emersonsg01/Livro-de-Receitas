/**
 * Gera supabase/seed.sql: continentes, países (nomes em português) e regiões do Brasil.
 * Uso: npx tsx scripts/gerar-seed-paises.ts
 */
import { writeFileSync } from "node:fs";
import countries from "i18n-iso-countries";
import pt from "i18n-iso-countries/langs/pt.json" with { type: "json" };
import { countries as lista } from "countries-list";

countries.registerLocale(pt);

const CONTINENTES: Record<string, [number, string]> = {
  AF: [1, "África"], NA: [2, "América do Norte"], SA: [3, "América do Sul"],
  AN: [4, "Antártida"], AS: [5, "Ásia"], EU: [6, "Europa"], OC: [7, "Oceania"],
};

const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const linhas: string[] = [];
linhas.push("-- Gerado por scripts/gerar-seed-paises.ts — não editar à mão.");
linhas.push("insert into public.continentes (id, nome) values");
linhas.push(Object.values(CONTINENTES).map(([id, nome]) => `  (${id}, ${q(nome)})`).join(",\n") + "\non conflict do nothing;");

const paises = Object.entries(lista)
  .map(([codigo, info]) => {
    const nome = countries.getName(codigo, "pt", { select: "official" }) ?? info.name;
    const cont = CONTINENTES[(info as { continent: string }).continent];
    return cont ? { codigo, nome, continente: cont[0] } : null;
  })
  .filter((p): p is { codigo: string; nome: string; continente: number } => p !== null)
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt"));

linhas.push("\ninsert into public.paises (codigo, nome, continente_id) values");
linhas.push(paises.map((p) => `  (${q(p.codigo)}, ${q(p.nome)}, ${p.continente})`).join(",\n") + "\non conflict (codigo) do nothing;");

linhas.push("\ninsert into public.regioes (pais_id, nome)");
linhas.push("select id, r from public.paises, unnest(array['Norte', 'Nordeste', 'Centro-Oeste', 'Sudeste', 'Sul']) as r");
linhas.push("where codigo = 'BR' on conflict do nothing;\n");

writeFileSync("supabase/seed.sql", linhas.join("\n"));
console.log(`seed.sql: ${paises.length} países`);
