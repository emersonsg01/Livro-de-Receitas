import { describe, expect, it } from "vitest";
import { excluirConta, type RepositorioConta } from "@/lib/conta/excluir";

const UID = "11111111-1111-1111-1111-111111111111";

function falso(op: { papel?: string | null; falharRemocaoUmaVez?: boolean } = {}) {
  const passos: string[] = [];
  let falhar = op.falharRemocaoUmaVez ?? false;
  const estado = {
    fotos: ["envios/" + UID + "/a.jpg", "fotos/7/b.jpg"],
    envios: [UID + "/a.jpg", UID + "/scan-x.jpg"],
    usuarioExiste: true,
  };
  const repo: RepositorioConta = {
    papel: async () => (passos.push("papel"), op.papel === undefined ? "usuario" : op.papel),
    bloquear: async () => void passos.push("bloquear"),
    apagarReceitasNaoAprovadas: async () => void passos.push("apagarReceitas"),
    marcarAprovadas: async () => void passos.push("marcarAprovadas"),
    fotosDoUsuario: async () => (passos.push("fotosDoUsuario"), [...estado.fotos]),
    listarEnvios: async () => (passos.push("listarEnvios"), [...estado.envios]),
    removerArquivos: async (bucket, chaves) => {
      if (falhar) { falhar = false; throw new Error("storage fora do ar"); }
      passos.push(`remover:${bucket}:${chaves.join(",")}`);
      if (bucket === "envios") estado.envios = estado.envios.filter((c) => !chaves.includes(c));
    },
    limparImagemDasReceitas: async (fotos) => void passos.push(`limparImagem:${fotos.join(",")}`),
    apagarFotos: async () => { passos.push("apagarFotos"); estado.fotos = []; },
    apagarUsuario: async () => { passos.push("apagarUsuario"); estado.usuarioExiste = false; },
  };
  return { repo, passos, estado };
}

const log = () => {};

describe("excluirConta", () => {
  it("segue a ordem: recusa admin, bloqueia novos envios, receitas, arquivos, fotos, usuário", async () => {
    const { repo, passos } = falso();
    await excluirConta(UID, { repo, log });
    expect(passos).toEqual([
      "papel",
      "bloquear",
      "apagarReceitas",
      "marcarAprovadas",
      "fotosDoUsuario",
      "listarEnvios",
      `remover:envios:${UID}/a.jpg,${UID}/scan-x.jpg`,
      "remover:fotos:7/b.jpg",
      "limparImagem:fotos/7/b.jpg",
      "apagarFotos",
      "apagarUsuario",
    ]);
  });

  it("recusa a conta do administrador sem apagar nada", async () => {
    const { repo, passos } = falso({ papel: "admin" });
    await expect(excluirConta(UID, { repo, log })).rejects.toThrow(/administrador/);
    expect(passos).toEqual(["papel"]);
  });

  it("recusa uid inválido", async () => {
    const { repo, passos } = falso();
    await expect(excluirConta("../x", { repo, log })).rejects.toThrow();
    expect(passos).toEqual([]);
  });

  it("repetir depois de falhar na remoção de arquivos conclui", async () => {
    const { repo, estado } = falso({ falharRemocaoUmaVez: true });
    await expect(excluirConta(UID, { repo, log })).rejects.toThrow(/storage/);
    expect(estado.usuarioExiste).toBe(true);
    await excluirConta(UID, { repo, log });
    expect(estado).toEqual({ fotos: [], envios: [], usuarioExiste: false });
  });
});
