// @vitest-environment node
import { describe, expect, it } from "vitest";
import { repositorioSupabase } from "@/lib/importacao/supabase";

/** Cliente falso: registra cada método encadeado e devolve sucesso. */
function clienteFalso() {
  const chamadas: unknown[][] = [];
  const cadeia: Record<string, unknown> = {};
  for (const m of ["update", "eq", "select", "insert", "single", "order", "range"]) {
    cadeia[m] = (...args: unknown[]) => { chamadas.push([m, ...args]); return cadeia; };
  }
  cadeia.then = (ok: (v: unknown) => void) => ok({ data: [], error: null });
  return { db: { from: (t: string) => { chamadas.push(["from", t]); return cadeia; } } as never, chamadas };
}

describe("repositorioSupabase.falhar", () => {
  it("só marca erro em importação ainda em processamento (nunca desfaz uma concluída)", async () => {
    const { db, chamadas } = clienteFalso();
    await repositorioSupabase(db).falhar(7, "falhou", { entrada: 1, saida: 2 }, 0.1);
    expect(chamadas).toContainEqual(["eq", "id", 7]);
    expect(chamadas).toContainEqual(["eq", "status", "processando"]);
  });
});
