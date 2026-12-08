import { z } from "zod";

export const MSG_IDADE = "É preciso ter pelo menos 13 anos para criar uma conta.";
export const IDADE_MINIMA = 13;

const RE_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

function dataValida(s: string): [number, number, number] | null {
  const m = RE_DATA.exec(s);
  if (!m) return null;
  const [a, mes, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(a, mes - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== mes - 1 || dt.getUTCDate() !== d) return null;
  return [a, mes, d];
}

/**
 * 13 anos completos em `hoje` (ambos YYYY-MM-DD), sem fuso horário.
 * Nascido em 29/02 completa aniversário em 01/03 nos anos não bissextos.
 */
export function temIdadeMinima(nasc: string, hoje: string): boolean {
  const n = dataValida(nasc);
  const h = dataValida(hoje);
  if (!n || !h) return false;
  const a = n[0] + IDADE_MINIMA;
  let [m, d] = [n[1], n[2]];
  if (!dataValida(`${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`)) { m = 3; d = 1; }
  const aniversario = `${a}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return aniversario <= hoje;
}

/** Data local de hoje em YYYY-MM-DD. */
/** Fuso de referência para "hoje" (idade mínima). O banco usa o mesmo em public.hoje_referencia(). */
export const FUSO_REFERENCIA = "America/Sao_Paulo";

export function hojeLocal(agora: Date = new Date()): string {
  // en-CA formata como AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSO_REFERENCIA, year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
}

const texto = (rotulo: string) =>
  z.string().trim().min(1, `Preencha ${rotulo}.`).max(60, `${rotulo[0].toUpperCase()}${rotulo.slice(1)} muito longo.`);

export const perfilSchema = z.object({
  nome: texto("o nome"),
  sobrenome: texto("o sobrenome"),
  dataNascimento: z
    .string()
    .regex(RE_DATA, "Informe a data de nascimento.")
    .refine((d) => dataValida(d) !== null, "Data de nascimento inválida.")
    .refine((d) => temIdadeMinima(d, hojeLocal()), MSG_IDADE),
  paisCodigo: z.string().regex(/^[A-Z]{2}$/, "Escolha o país."),
  estado: z.string().trim().min(1, "Escolha o estado.").max(80),
  cidade: z.string().trim().min(1, "Escolha a cidade.").max(80),
});
export type DadosPerfil = z.infer<typeof perfilSchema>;

export const senhaSchema = z.string().min(8, "A senha precisa ter pelo menos 8 caracteres.").max(72, "A senha pode ter no máximo 72 caracteres.");
