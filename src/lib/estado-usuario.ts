import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/tipos";
import { papelEfetivo, type EstadoUsuario } from "@/lib/portoes";

export type PerfilResumo = {
  papel: "usuario" | "moderador" | "admin";
  bloqueado: boolean;
  precisa_trocar_senha: boolean;
  perfil_completo: boolean;
  nome: string | null;
  sobrenome: string | null;
  tema: Database["public"]["Enums"]["tema_app"];
  aparencia: Database["public"]["Enums"]["aparencia_app"];
};

/** Lê usuário + perfil e monta o estado usado pelos portões. */
export async function lerEstadoUsuario(
  supabase: SupabaseClient<Database>,
): Promise<{ estado: EstadoUsuario; usuario: User | null; perfil: PerfilResumo | null }> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { estado: { logado: false }, usuario: null, perfil: null };
  const { data } = await supabase
    .from("profiles")
    .select("papel, bloqueado, precisa_trocar_senha, perfil_completo, nome, sobrenome, tema, aparencia")
    .eq("user_id", user.id)
    .maybeSingle();
  const perfil = (data as PerfilResumo | null) ?? null;
  return {
    usuario: user,
    perfil,
    estado: {
      logado: true,
      perfilCompleto: perfil?.perfil_completo ?? false,
      precisaTrocarSenha: perfil?.precisa_trocar_senha ?? false,
      papel: papelEfetivo(perfil?.papel, perfil?.bloqueado ?? false),
    },
  };
}
