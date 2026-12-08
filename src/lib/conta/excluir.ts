// Exclusão da própria conta. Cada passo é idempotente: se algo falhar no meio,
// repetir a exclusão retoma de onde parou. O usuário em auth é o último a sair,
// para que uma falha nunca deixe arquivos ou fotos órfãos sem dono identificável.

export interface RepositorioConta {
  papel(uid: string): Promise<string | null>;
  /** Marca o perfil como bloqueado: as regras do banco recusam novos envios durante a exclusão. */
  bloquear(uid: string): Promise<void>;
  /** Pendentes, rejeitadas e revisões pendentes do usuário. */
  apagarReceitasNaoAprovadas(uid: string): Promise<void>;
  /** Aprovadas ficam públicas: marca "autor removido" e descarta o scan privado (imagem_original). */
  marcarAprovadas(uid: string): Promise<void>;
  /** Caminhos "<bucket>/<chave>" das fotos de pratos do usuário. */
  fotosDoUsuario(uid: string): Promise<string[]>;
  /** Chaves (sem o bucket) dos arquivos em envios/<uid>/. */
  listarEnvios(uid: string): Promise<string[]>;
  removerArquivos(bucket: "envios" | "fotos", chaves: string[]): Promise<void>;
  /** Tira de receitas.imagem a URL pública das fotos que vão ser apagadas. */
  limparImagemDasReceitas(fotos: string[]): Promise<void>;
  apagarFotos(uid: string): Promise<void>;
  apagarUsuario(uid: string): Promise<void>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function excluirConta(uid: string, deps: { repo: RepositorioConta; log: (msg: string) => void }): Promise<void> {
  const { repo, log } = deps;
  if (!UUID.test(uid)) throw new Error("Identificador de usuário inválido.");
  if ((await repo.papel(uid)) === "admin") throw new Error("A conta do administrador não pode ser excluída por aqui.");

  // Primeiro bloqueia: nada enviado em outra aba durante a exclusão escapa da limpeza.
  await repo.bloquear(uid);
  await repo.apagarReceitasNaoAprovadas(uid);
  await repo.marcarAprovadas(uid);

  const fotos = await repo.fotosDoUsuario(uid);
  const envios = new Set(await repo.listarEnvios(uid));
  for (const f of fotos) if (f.startsWith("envios/")) envios.add(f.slice("envios/".length));
  const publicas = fotos.filter((f) => f.startsWith("fotos/"));
  if (envios.size) await repo.removerArquivos("envios", [...envios]);
  if (publicas.length) {
    await repo.removerArquivos("fotos", publicas.map((f) => f.slice("fotos/".length)));
    await repo.limparImagemDasReceitas(publicas);
  }
  await repo.apagarFotos(uid);
  await repo.apagarUsuario(uid);
  log(`conta ${uid} excluída (${envios.size} envio(s), ${publicas.length} foto(s) pública(s))`);
}
