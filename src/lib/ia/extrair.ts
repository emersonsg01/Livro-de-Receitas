import { ExtracaoSchema, normalizarExtracao, type Extracao } from "./esquema";
import { instrucaoPara, PROMPT_SISTEMA, type ModoExtracao } from "./prompt";
import type { Pagina, ProvedorIA, Uso } from "./tipos";

export type CodigoErroExtracao = "recusa" | "limite_tokens" | "formato" | "conexao";

export class ErroExtracao extends Error {
  constructor(public readonly codigo: CodigoErroExtracao, mensagem: string) {
    super(mensagem);
    this.name = "ErroExtracao";
  }
}

/** Lê páginas com o provedor escolhido e devolve as receitas já validadas e normalizadas. */
export async function extrairReceitas(
  provedor: ProvedorIA,
  paginas: Pagina[],
  opcoes: { paises: Set<string>; modo: ModoExtracao },
): Promise<{ extracao: Extracao; uso: Uso }> {
  const r = await provedor.gerar({ sistema: PROMPT_SISTEMA, instrucao: instrucaoPara(opcoes.modo, paginas.length), paginas });
  if (r.parada === "recusa") throw new ErroExtracao("recusa", "A IA se recusou a ler esta página.");
  if (r.parada === "limite_tokens") {
    throw new ErroExtracao("limite_tokens", "A resposta da IA ficou longa demais e foi cortada. Tente a página sozinha ou com outra IA.");
  }
  const lido = ExtracaoSchema.safeParse(r.bruto);
  if (!lido.success) throw new ErroExtracao("formato", "A IA devolveu uma resposta fora do formato esperado.");
  return { extracao: normalizarExtracao(lido.data, opcoes.paises), uso: r.uso };
}
