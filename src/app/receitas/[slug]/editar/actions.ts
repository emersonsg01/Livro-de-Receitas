"use server";

import { enviarOuEditar } from "@/lib/receitas/acoes-envio";
import type { EstadoReceita } from "@/components/receitas/FormReceita";

export async function enviarEdicao(revisaoDe: number, _: EstadoReceita, form: FormData): Promise<EstadoReceita> {
  return enviarOuEditar(form, revisaoDe);
}
