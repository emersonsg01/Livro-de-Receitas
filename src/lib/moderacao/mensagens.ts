/** Mensagens de retorno do painel, por código na URL (?ok= / ?erro=). Nada de texto livre vindo da URL. */
export function mensagemPainel(sp: Record<string, string | string[] | undefined>): { ok?: string; erro?: string } {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const n = Number.parseInt(um(sp.n), 10);
  const ok: Record<string, string> = {
    aprovada: "Receita aprovada.", recusada: "Receita recusada.", ligada: "Receita ligada ao prato.",
    juntadas: "Receitas juntadas.", salva: "Alterações salvas.",
    lote: `${Number.isFinite(n) ? n : 0} ${n === 1 ? "receita aprovada" : "receitas aprovadas"}.`,
    foto_aprovada: "Foto aprovada.", foto_recusada: "Foto recusada.",
    ing_criado: "Ingrediente criado.", ing_salvo: "Ingrediente salvo.", ing_mesclado: "Ingredientes mesclados.",
    usuario: "Usuário atualizado.",
    sugestao: "Sugestão resolvida.", foto_descartada: "Foto sugerida descartada.", livro: "Livro atualizado.",
  };
  const erro: Record<string, string> = {
    falhou: "Não foi possível concluir. Atualize a página e tente de novo.",
    juntar: "Só é possível juntar duas receitas pendentes diferentes.",
    prato: "Escolha um prato ou escreva o nome do prato novo (pelo menos 3 letras).",
    motivo: "Escreva o motivo (pelo menos 3 letras).",
    ing_dup: "Já existe um ingrediente com esse nome.",
    ing_nome: "Escreva o nome do ingrediente (pelo menos 2 letras).",
    ing_pai: "Família inválida: escolha um ingrediente existente que não seja ele mesmo nem um dos seus filhos.",
    ing_mescla: "Não foi possível mesclar: escolha outro ingrediente existente que não seja filho deste.",
    usuario: "Não foi possível atualizar o usuário.",
    sugestoes: "Resolva os ingredientes sugeridos antes de aprovar.",
    sugestao: "Escolha um ingrediente do cadastro para ligar.",
    livro: "Só o admin pode mudar isso.",
  };
  const de = (t: Record<string, string>, k: string) => (Object.hasOwn(t, k) ? t[k] : undefined);
  return { ok: de(ok, um(sp.ok)), erro: de(erro, um(sp.erro)) };
}
