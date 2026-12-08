/** Mensagens de retorno do painel, por código na URL (?ok= / ?erro=). Nada de texto livre vindo da URL. */
export function mensagemPainel(sp: Record<string, string | string[] | undefined>): { ok?: string; erro?: string } {
  const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const n = Number.parseInt(um(sp.n), 10);
  const ok: Record<string, string> = {
    aprovada: "Receita aprovada.", recusada: "Receita recusada.", ligada: "Receita ligada ao prato.",
    juntadas: "Receitas juntadas.", salva: "Alterações salvas.",
    lote: `${Number.isFinite(n) ? n : 0} ${n === 1 ? "receita aprovada" : "receitas aprovadas"}.`,
    foto_aprovada: "Foto aprovada.", foto_recusada: "Foto recusada.",
  };
  const erro: Record<string, string> = {
    falhou: "Não foi possível concluir. Atualize a página e tente de novo.",
    juntar: "Só é possível juntar duas receitas pendentes diferentes.",
    prato: "Escolha um prato ou escreva o nome do prato novo (pelo menos 3 letras).",
  };
  return { ok: ok[um(sp.ok)], erro: erro[um(sp.erro)] };
}
