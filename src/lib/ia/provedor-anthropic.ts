import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ExtracaoSchema } from "./esquema";
import { ErroExtracao } from "./extrair";
import type { ProvedorIA } from "./tipos";

export const MODELO_PADRAO = "claude-opus-5-5";

type ClienteSdk = { beta: { messages: { create: Anthropic["beta"]["messages"]["create"] } } };

/** O JSON da saída estruturada; null quando cortado ou inválido (quem chama decide pela parada). */
function lerJsonDaResposta(conteudo: { type: string; text?: string }[]): unknown {
  const texto = conteudo.filter((b) => b.type === "text").map((b) => b.text ?? "").join("");
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

/** Claude com visão e saída estruturada; recusas por política caem no modelo reserva do servidor. */
export function criarProvedorAnthropic(cliente: ClienteSdk, modelo = MODELO_PADRAO): ProvedorIA {
  return {
    nome: "anthropic",
    modelo,
    paraleloPadrao: 3,
    async gerar({ sistema, instrucao, paginas }) {
      try {
        // create, não parse: o parse do SDK lança erro antes de devolver quando o JSON vem cortado
        // (max_tokens) ou a resposta é uma recusa em texto, e aí a parada nunca seria vista.
        const resp = await cliente.beta.messages.create({
          model: modelo,
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "medium", format: betaZodOutputFormat(ExtracaoSchema) },
          system: sistema,
          messages: [{
            role: "user",
            content: [
              ...paginas.map((p) => ({ type: "image" as const, source: { type: "base64" as const, media_type: p.tipo, data: p.base64 } })),
              { type: "text" as const, text: instrucao },
            ],
          }],
        });
        return {
          bruto: resp.stop_reason === "refusal" || resp.stop_reason === "max_tokens" ? null : lerJsonDaResposta(resp.content),
          parada: resp.stop_reason === "refusal" ? "recusa" : resp.stop_reason === "max_tokens" ? "limite_tokens" : "ok",
          uso: { entrada: resp.usage.input_tokens, saida: resp.usage.output_tokens },
        };
      } catch (e) {
        if (e instanceof Anthropic.AuthenticationError) throw new ErroExtracao("conexao", "A chave da Anthropic (ANTHROPIC_API_KEY) foi recusada.");
        if (e instanceof Anthropic.APIConnectionError) throw new ErroExtracao("conexao", "Não foi possível falar com a API da Anthropic.");
        throw e;
      }
    },
  };
}
