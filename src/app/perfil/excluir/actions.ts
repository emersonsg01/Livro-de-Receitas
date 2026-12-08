"use server";

import { redirect } from "next/navigation";
import { criarClienteServidor } from "@/lib/supabase/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { excluirConta } from "@/lib/conta/excluir";
import { repositorioConta } from "@/lib/conta/supabase";
import type { EstadoForm } from "@/app/entrar/actions";

export async function excluirMinhaConta(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const supabase = await criarClienteServidor();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/entrar?volta=%2Fperfil%2Fexcluir");
  if (String(form.get("confirmacao") ?? "").trim() !== "EXCLUIR") {
    return { erro: "Digite EXCLUIR, em maiúsculas, para confirmar." };
  }
  try {
    await excluirConta(user.id, { repo: repositorioConta(criarClienteAdmin()), log: (m) => console.info(m) });
  } catch (e) {
    const msg = e instanceof Error && /administrador/.test(e.message) ? e.message : "Não foi possível excluir a conta agora. Tente de novo em instantes.";
    if (!/administrador/.test(msg)) console.error("excluir conta:", e);
    return { erro: msg };
  }
  // O usuário já não existe no auth: limpa só os cookies desta sessão.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/?conta=excluida");
}
