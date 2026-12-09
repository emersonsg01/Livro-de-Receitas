import { describe, expect, it, test } from "vitest";
import { destinoPortao } from "@/lib/portoes";

const ok = { logado: true, perfilCompleto: true, precisaTrocarSenha: false, papel: "usuario" } as const;

test("visitante em rota pública passa", () => expect(destinoPortao({ logado: false }, "/")).toBeNull());
test("visitante em /perfil vai para entrar", () =>
  expect(destinoPortao({ logado: false }, "/perfil")).toBe("/entrar?volta=%2Fperfil"));
test("troca de senha tem prioridade sobre perfil", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false, precisaTrocarSenha: true }, "/perfil")).toBe("/trocar-senha"));
test("perfil incompleto é levado a completar, inclusive na home", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/")).toBe("/completar-perfil"));
test("perfil incompleto pode ler termos", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/termos")).toBeNull());
test("usuário comum fora do admin", () => expect(destinoPortao(ok, "/admin")).toBe("/"));
test("moderador entra no admin", () => expect(destinoPortao({ ...ok, papel: "moderador" }, "/admin/fila")).toBeNull());
test("sem loop na própria página do portão", () =>
  expect(destinoPortao({ ...ok, precisaTrocarSenha: true }, "/trocar-senha")).toBeNull());
test("prefixo não confunde rotas parecidas", () =>
  expect(destinoPortao({ logado: false }, "/entrarx")).toBe("/entrar?volta=%2Fentrarx"));
test("visitante pode ver receitas públicas", () => expect(destinoPortao({ logado: false }, "/receitas/galinhada")).toBeNull());
test("logado e completo não precisa voltar a completar perfil", () =>
  expect(destinoPortao(ok, "/completar-perfil")).toBe("/"));
test("catálogo de locais é livre para quem está completando o perfil", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/api/locais")).toBeNull());
test("catálogo de locais é livre para visitantes", () => expect(destinoPortao({ logado: false }, "/api/locais")).toBeNull());
test("sugestões de ingredientes são livres para visitantes", () =>
  expect(destinoPortao({ logado: false }, "/api/ingredientes")).toBeNull());
test("sugestões de ingredientes são livres para quem está completando o perfil", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/api/ingredientes")).toBeNull());
test("excluir a conta não depende de completar o perfil", () =>
  expect(destinoPortao({ ...ok, perfilCompleto: false }, "/perfil/excluir")).toBeNull());
test("visitante em /perfil/excluir vai para entrar", () =>
  expect(destinoPortao({ logado: false }, "/perfil/excluir")).toBe("/entrar?volta=%2Fperfil%2Fexcluir"));
test("visitante abre a página e o callback de exclusão de dados da Meta", () => {
  expect(destinoPortao({ logado: false }, "/exclusao-de-dados")).toBeNull();
  expect(destinoPortao({ logado: false }, "/api/meta/exclusao-de-dados")).toBeNull();
});

describe("papelEfetivo", () => {
  it("moderador bloqueado vira usuário comum; os outros ficam como estão", async () => {
    const { papelEfetivo } = await import("@/lib/portoes");
    expect(papelEfetivo("moderador", true)).toBe("usuario");
    expect(papelEfetivo("moderador", false)).toBe("moderador");
    expect(papelEfetivo("admin", true)).toBe("admin");
    expect(papelEfetivo("usuario", true)).toBe("usuario");
    expect(papelEfetivo(undefined, false)).toBe("usuario");
  });
});

test("logado em /entrar ou /cadastro vai para o início", () => {
  expect(destinoPortao(ok, "/entrar")).toBe("/");
  expect(destinoPortao(ok, "/cadastro")).toBe("/");
});

test("depois do login com volta=/entrar, vai para o início em vez de voltar ao formulário", () =>
  expect(destinoPortao(ok, "/entrar") ?? "/entrar").toBe("/"));

test("logado com senha provisória em /entrar vai trocar a senha", () =>
  expect(destinoPortao({ ...ok, precisaTrocarSenha: true }, "/entrar")).toBe("/trocar-senha"));
