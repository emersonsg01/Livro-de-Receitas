/**
 * Importa os livros escaneados de receitas-escaneadas/ (uma pasta por livro) usando a IA configurada.
 * Uso: npm run importar -- [--livro "Nome da pasta"] [--paralelo N] [--simular] [--raiz pasta]
 * Lê .env.local (Supabase, service role e IA). Rodar de novo continua de onde parou.
 * Tesseract Studio / Emerson de Souza Gonçalves — https://portifolio-henna-omega.vercel.app/
 */
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { TIPOS_ACEITOS } from "../src/lib/ia/arquivos";
import { obterProvedorIA, descreverProvedorIA } from "../src/lib/ia/cliente";
import { importarLivros } from "../src/lib/importacao/nucleo";
import { formatarRelatorio } from "../src/lib/importacao/relatorio";
import { criarClienteServico, repositorioSupabase } from "../src/lib/importacao/supabase";

function falhar(msg: string): never {
  console.error(`Erro: ${msg}`);
  process.exit(1);
}

async function listar(raiz: string) {
  const saida: { livro: string; arquivo: string }[] = [];
  for (const pasta of await readdir(raiz, { withFileTypes: true })) {
    if (!pasta.isDirectory() || pasta.name.startsWith(".")) continue;
    for (const f of await readdir(join(raiz, pasta.name), { withFileTypes: true })) {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      if (f.isFile() && (TIPOS_ACEITOS as readonly string[]).includes(ext)) saida.push({ livro: pasta.name, arquivo: f.name });
    }
  }
  return saida;
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const { values } = parseArgs({
    options: {
      livro: { type: "string" },
      paralelo: { type: "string" },
      simular: { type: "boolean", default: false },
      raiz: { type: "string", default: "receitas-escaneadas" },
      ajuda: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.ajuda) {
    console.log("npm run importar -- [--livro \"Pasta\"] [--paralelo N] [--simular] [--raiz pasta]");
    console.log("Tesseract Studio / Emerson de Souza Gonçalves — https://portifolio-henna-omega.vercel.app/");
    return;
  }
  const paralelo = values.paralelo === undefined ? undefined : Number(values.paralelo);
  if (paralelo !== undefined && (!Number.isInteger(paralelo) || paralelo < 1 || paralelo > 16)) falhar("--paralelo deve ser um número de 1 a 16.");
  if (!existsSync(values.raiz)) falhar(`a pasta ${values.raiz} não existe.`);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? falhar("NEXT_PUBLIC_SUPABASE_URL ausente (.env.local).");
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? falhar("SUPABASE_SERVICE_ROLE_KEY ausente (.env.local).");
  const provedor = obterProvedorIA();
  if (!provedor && !values.simular) {
    falhar("nenhuma IA configurada. Defina ANTHROPIC_API_KEY, ou IA_PROVEDOR=local com IA_LOCAL_MODELO (veja o README), ou use --simular.");
  }
  console.log(`IA: ${descreverProvedorIA()}${values.simular ? " — simulação, nada será enviado" : ""}`);

  const controle = new AbortController();
  process.on("SIGINT", () => {
    if (controle.signal.aborted) process.exit(130);
    console.log("\nInterrompendo: terminando as páginas em andamento (Ctrl+C de novo para sair já)...");
    controle.abort();
  });

  const rel = await importarLivros(
    { raiz: values.raiz, livro: values.livro, paralelo, simular: values.simular, sinal: controle.signal },
    { repo: repositorioSupabase(criarClienteServico(url, chave)), provedor, lerArquivo: (c) => readFile(c), listar, log: (l) => console.log(l) },
  );
  console.log(formatarRelatorio(rel));
  if (rel.erros.length) process.exitCode = 2;
}

main().catch((e) => falhar((e as Error).message));
