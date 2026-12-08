import Anthropic from "@anthropic-ai/sdk";
import { criarProvedorAnthropic, MODELO_PADRAO } from "./provedor-anthropic";
import { criarProvedorLocal, URL_LOCAL_PADRAO } from "./provedor-local";
import { provedorSimulado } from "./simulada";
import type { ProvedorIA } from "./tipos";

// Sem "server-only": o importador (CLI) também usa este módulo. As variáveis lidas aqui não têm
// prefixo NEXT_PUBLIC_, então o Next nunca as coloca no código do navegador.
type Ambiente = Record<string, string | undefined>;

/** Provedor de IA configurado no ambiente, ou null quando nenhum está pronto para uso. */
export function obterProvedorIA(env: Ambiente = process.env): ProvedorIA | null {
  if (env.IA_SIMULADA === "1") return env.NODE_ENV === "production" ? null : provedorSimulado();
  if (env.IA_PROVEDOR === "local") {
    if (!env.IA_LOCAL_MODELO) return null;
    return criarProvedorLocal({ url: env.IA_LOCAL_URL || URL_LOCAL_PADRAO, modelo: env.IA_LOCAL_MODELO, chave: env.IA_LOCAL_CHAVE || undefined });
  }
  if (!env.ANTHROPIC_API_KEY) return null;
  return criarProvedorAnthropic(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 5 }), env.ANTHROPIC_MODELO || MODELO_PADRAO);
}

/** Descrição curta do provedor para o painel e o relatório do importador. */
export function descreverProvedorIA(env: Ambiente = process.env): string {
  const p = obterProvedorIA(env);
  if (!p) return "Nenhuma IA configurada";
  if (p.nome === "local") return `IA local: ${p.modelo} em ${(env.IA_LOCAL_URL || URL_LOCAL_PADRAO).replace(/\/+$/, "")}`;
  if (p.nome === "simulado") return "IA simulada (testes)";
  return `Claude (${p.modelo})`;
}
