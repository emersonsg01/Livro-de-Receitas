import type { Relatorio } from "./nucleo";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Relatório legível do importador (impresso no fim, ou ao interromper com Ctrl+C). */
export function formatarRelatorio(r: Relatorio): string {
  const linhas = [
    "",
    r.simulado ? "=== Estimativa (nada foi enviado nem gravado) ===" : r.interrompido ? "=== Relatório parcial (interrompido) ===" : "=== Relatório da importação ===",
    `IA: ${r.provedor}`,
    `${plural(r.arquivos, "arquivo lido", "arquivos lidos")}, ${plural(r.paginas, "página", "páginas")}`,
    `${plural(r.puladas, "pulada (já importada)", "puladas (já importadas)")}`,
  ];
  if (r.bloqueados) linhas.push(`${plural(r.bloqueados, "arquivo de livro bloqueado", "arquivos de livros bloqueados")}`);
  if (!r.simulado) {
    linhas.push(`${plural(r.concluidas, "concluída", "concluídas")}, ${plural(r.receitas, "receita gravada", "receitas gravadas")} (pendentes de revisão)`);
  }
  linhas.push(`Tokens: ${r.tokens.entrada.toLocaleString("pt-BR")} de entrada, ${r.tokens.saida.toLocaleString("pt-BR")} de saída`);
  linhas.push(`${r.simulado ? "Custo estimado" : "Custo"}: US$ ${r.custoUsd.toFixed(2)}${r.custoUsd === 0 && !r.provedor.startsWith("Claude") ? " (IA local ou simulada não tem custo de API)" : ""}`);
  if (r.erros.length) {
    linhas.push(`${plural(r.erros.length, "erro", "erros")} (rode de novo para tentar só estas páginas):`);
    for (const e of r.erros) linhas.push(`  - ${e.arquivo}: ${e.mensagem}`);
  }
  return linhas.join("\n");
}
