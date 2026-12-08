export type Canonico = { id: number; nome: string; sinonimos: string[] };
export type Casamento = { ingrediente_id: number } | { nome_sugerido: string };

const chave = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

/**
 * Liga cada ingrediente lido ao cadastro canônico (nome ou sinônimo, sem acento, singular simples).
 * O que não tem correspondente vira sugestão para a moderação.
 */
export function casarIngredientes(itens: { nome: string }[], canonicos: Canonico[]): Casamento[] {
  const indice = new Map<string, number>();
  for (const c of canonicos) {
    for (const nome of [c.nome, ...c.sinonimos]) if (!indice.has(chave(nome))) indice.set(chave(nome), c.id);
  }
  return itens.map(({ nome }) => {
    const k = chave(nome);
    for (const candidato of [k, k.replace(/es$/, ""), k.replace(/s$/, "")]) {
      const id = indice.get(candidato);
      if (id !== undefined) return { ingrediente_id: id };
    }
    return { nome_sugerido: nome.trim().replace(/\s+/g, " ").toLowerCase() };
  });
}
