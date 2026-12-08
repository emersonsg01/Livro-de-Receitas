import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import { urlPublica } from "@/lib/imagens/urls";
import type { RepositorioConta } from "./excluir";

function ok(r: { error: { message: string } | null }, oQue: string) {
  if (r.error) throw new Error(`${oQue}: ${r.error.message}`);
}

/** Repositório com a service role (ignora RLS). Só no servidor. */
export function repositorioConta(db: SupabaseClient<Database>): RepositorioConta {
  return {
    async papel(uid) {
      const r = await db.from("profiles").select("papel").eq("user_id", uid).maybeSingle();
      ok(r, "papel");
      return r.data?.papel ?? null;
    },
    async bloquear(uid) {
      ok(await db.from("profiles").update({ bloqueado: true }).eq("user_id", uid), "bloquear");
    },
    async apagarReceitasNaoAprovadas(uid) {
      ok(await db.from("receitas").delete().eq("autor_id", uid).neq("status", "aprovada"), "apagar receitas");
    },
    async marcarAprovadas(uid) {
      ok(await db.from("receitas").update({ autor_removido: true, imagem_original: null }).eq("autor_id", uid), "marcar aprovadas");
    },
    async fotosDoUsuario(uid) {
      const r = await db.from("fotos_pratos").select("imagem").eq("usuario_id", uid);
      ok(r, "fotos");
      return (r.data ?? []).map((f) => f.imagem);
    },
    async listarEnvios(uid) {
      const chaves: string[] = [];
      for (let offset = 0; ; offset += 100) {
        const r = await db.storage.from("envios").list(uid, { limit: 100, offset });
        ok(r, "listar envios");
        const lote = (r.data ?? []).filter((o) => o.id != null).map((o) => `${uid}/${o.name}`);
        chaves.push(...lote);
        if ((r.data ?? []).length < 100) return chaves;
      }
    },
    async removerArquivos(bucket, chaves) {
      for (let i = 0; i < chaves.length; i += 100) {
        ok(await db.storage.from(bucket).remove(chaves.slice(i, i + 100)), `remover ${bucket}`);
      }
    },
    async limparImagemDasReceitas(fotos) {
      const urls = fotos.map((f) => urlPublica(f)).filter((u): u is string => !!u);
      if (urls.length) ok(await db.from("receitas").update({ imagem: null }).in("imagem", urls), "limpar imagem");
    },
    async apagarFotos(uid) {
      ok(await db.from("fotos_pratos").delete().eq("usuario_id", uid), "apagar fotos");
    },
    async apagarUsuario(uid) {
      const r = await db.auth.admin.deleteUser(uid);
      if (r.error && r.error.status !== 404) throw new Error(`apagar usuário: ${r.error.message}`);
    },
  };
}
