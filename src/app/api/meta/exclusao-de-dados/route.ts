import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { criarClienteAdmin } from "@/lib/supabase/admin";
import { lerSignedRequest } from "@/lib/conta/meta";
import { excluirConta } from "@/lib/conta/excluir";
import { repositorioConta } from "@/lib/conta/supabase";
import { origemAtual } from "@/lib/origem";

/**
 * Callback de exclusão de dados da Meta ("Data Deletion Request URL" do app do Facebook).
 * Recebe `signed_request`, apaga a conta ligada àquela identidade e devolve a URL de status
 * e o código de confirmação, no formato que a Meta espera.
 */
export async function POST(request: NextRequest) {
  const segredo = process.env.META_APP_SECRET;
  if (!segredo) return NextResponse.json({ erro: "Exclusão de dados da Meta não configurada." }, { status: 503 });

  const form = await request.formData().catch(() => null);
  const sr = form?.get("signed_request");
  const dados = typeof sr === "string" ? lerSignedRequest(sr, segredo) : null;
  if (!dados) return NextResponse.json({ erro: "signed_request inválido." }, { status: 400 });

  const db = criarClienteAdmin();
  const { data: uid, error } = await db.rpc("usuario_por_identidade", { provedor: "facebook", id_externo: dados.user_id });
  if (error) {
    console.error("meta exclusão: identidade", error.message);
    return NextResponse.json({ erro: "Falha temporária." }, { status: 500 });
  }
  if (uid) {
    try {
      await excluirConta(uid, { repo: repositorioConta(db), log: (m) => console.info(`meta exclusão: ${m}`) });
    } catch (e) {
      console.error("meta exclusão:", e);
      return NextResponse.json({ erro: "Falha temporária." }, { status: 500 });
    }
  }

  const codigo = randomBytes(12).toString("hex");
  const { error: eReg } = await db.from("pedidos_exclusao").insert({ codigo, status: uid ? "concluido" : "sem_dados" });
  if (eReg) console.error("meta exclusão: registrar pedido", eReg.message);
  return NextResponse.json({ url: `${await origemAtual()}/exclusao-de-dados?codigo=${codigo}`, confirmation_code: codigo });
}
