"use server";

import { enviarOuEditar } from "@/lib/receitas/acoes-envio";
import type { EstadoReceita } from "@/components/receitas/FormReceita";

export async function enviarReceita(_: EstadoReceita, form: FormData): Promise<EstadoReceita> {
  return enviarOuEditar(form);
}
