/** Uma página pronta para a IA: sempre JPEG (PDF e HEIC são convertidos antes). */
export type Pagina = { tipo: "image/jpeg"; base64: string };

export type Uso = { entrada: number; saida: number };

export type NomeProvedor = "anthropic" | "local" | "simulado";

export type PedidoProvedor = { sistema: string; instrucao: string; paginas: Pagina[] };

export type RespostaProvedor = {
  /** JSON devolvido pela IA, ainda não validado; null quando não veio JSON utilizável. */
  bruto: unknown | null;
  parada: "ok" | "recusa" | "limite_tokens";
  uso: Uso;
};

/** Um modelo de visão que lê páginas: Claude, um servidor local (LM Studio, Ollama…) ou o simulado. */
export interface ProvedorIA {
  nome: NomeProvedor;
  modelo: string;
  paraleloPadrao: number;
  gerar(pedido: PedidoProvedor): Promise<RespostaProvedor>;
}
