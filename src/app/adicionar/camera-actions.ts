"use server";

import { criarClienteServidor } from "@/lib/supabase/server";
import { MSG_BLOQUEADO } from "@/lib/receitas/acoes-envio";
import type { ValoresReceita } from "@/components/receitas/FormReceita";
import { lerPaginas } from "@/lib/ia/arquivos";
import { obterProvedorIA } from "@/lib/ia/cliente";
import { ErroExtracao, extrairReceitas } from "@/lib/ia/extrair";
import { casarIngredientes } from "@/lib/ia/ingredientes";
import { paraValoresDoFormulario, type CasadoComNome, type Sugerido } from "@/lib/ia/para-formulario";

export type ResultadoCamera =
  | { ok: true; valores: ValoresReceita; sugeridos: Sugerido[]; incertos: string[]; caminho: string; outras: number }
  | { ok: false; erro: string };

const MSG_SEM_RECEITA = "Não encontramos uma receita nesta foto. Tente outra foto, com a página inteira e boa luz.";

const MSG_ERRO_IA: Record<ErroExtracao["codigo"], string> = {
  recusa: "Não conseguimos ler esta foto. Tente outra, ou preencha à mão.",
  limite_tokens: "A página tem texto demais para ler de uma vez. Fotografe só a receita, ou preencha à mão.",
  formato: "A leitura falhou desta vez. Tente de novo em instantes.",
  conexao: "A leitura por foto está indisponível agora. Tente mais tarde, ou preencha à mão.",
};

function limiteDiario(): number {
  const n = Number(process.env.EXTRACOES_DIA_POR_USUARIO);
  return Number.isInteger(n) && n > 0 ? n : 10;
}

/**
 * Lê a foto da página que o navegador subiu para envios/<uid>/scan-<uuid>.jpg e devolve os valores
 * para preencher o formulário. Cada leitura conta no limite diário (só quando a IA vai ser chamada).
 */
export async function extrairDaFoto(caminho: string): Promise<ResultadoCamera> {
  const supabase = await criarClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, erro: "Entre na sua conta para usar a câmera." };
  const chave = caminho.startsWith("envios/") ? caminho.slice("envios/".length) : "";
  if (!new RegExp(`^${user.id}/scan-[0-9a-f-]{36}\\.jpg$`).test(chave)) return { ok: false, erro: "Envio inválido." };
  const { data: bloqueado } = await supabase.rpc("eh_bloqueado");
  if (bloqueado) return { ok: false, erro: MSG_BLOQUEADO };

  const provedor = obterProvedorIA();
  if (!provedor) return { ok: false, erro: "A leitura por foto não está disponível neste site. Preencha à mão." };

  const limite = limiteDiario();
  const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: eConta } = await supabase.from("extracoes_camera")
    .select("id", { count: "exact", head: true }).eq("usuario_id", user.id).gte("criado_em", desde);
  if (eConta) return { ok: false, erro: "Não foi possível ler agora. Tente de novo em instantes." };
  if ((count ?? 0) >= limite) {
    return { ok: false, erro: `Você chegou ao limite de ${limite} leituras por foto em 24 horas. Tente mais tarde, ou preencha à mão.` };
  }

  const { data: arquivo, error: eBaixar } = await supabase.storage.from("envios").download(chave);
  if (eBaixar || !arquivo) return { ok: false, erro: "Não encontramos a foto enviada. Tente de novo." };
  let paginas;
  try {
    paginas = await lerPaginas(Buffer.from(await arquivo.arrayBuffer()), ".jpg");
  } catch {
    return { ok: false, erro: "Não conseguimos abrir esta imagem. Tente outra foto (JPG ou PNG)." };
  }

  const { error: eRegistro } = await supabase.from("extracoes_camera").insert({ usuario_id: user.id });
  if (eRegistro) return { ok: false, erro: MSG_BLOQUEADO };

  const [{ data: paises }, { data: canonicos }] = await Promise.all([
    supabase.from("paises").select("codigo"),
    supabase.from("ingredientes").select("id, nome, sinonimos"),
  ]);
  let receitas;
  try {
    const lido = await extrairReceitas(provedor, paginas.slice(0, 1), {
      paises: new Set((paises ?? []).map((p) => p.codigo.trim())),
      modo: "pagina",
    });
    receitas = lido.extracao.receitas;
  } catch (e) {
    return { ok: false, erro: e instanceof ErroExtracao ? MSG_ERRO_IA[e.codigo] : MSG_ERRO_IA.conexao };
  }
  const receita = receitas[0];
  if (!receita) return { ok: false, erro: MSG_SEM_RECEITA };

  const lista = canonicos ?? [];
  const nomes = new Map(lista.map((c) => [c.id, c.nome]));
  const casados: CasadoComNome[] = casarIngredientes(receita.ingredientes, lista).map((c) =>
    "ingrediente_id" in c ? { ingrediente_id: c.ingrediente_id, nome: nomes.get(c.ingrediente_id) ?? "" } : c,
  );
  return { ok: true, ...paraValoresDoFormulario(receita, casados), caminho, outras: receitas.length - 1 };
}
