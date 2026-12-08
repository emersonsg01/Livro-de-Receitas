import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./tipos";

/** Cliente com service role: ignora RLS. Só no servidor, só para tarefas administrativas. */
export function criarClienteAdmin() {
  return createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
