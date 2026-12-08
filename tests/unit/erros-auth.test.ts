import { expect, test } from "vitest";
import { traduzirErroAuth } from "@/lib/auth/erros";
import { caminhoSeguro } from "@/lib/caminho-seguro";

test("traduz credenciais inválidas", () => expect(traduzirErroAuth({ code: "invalid_credentials" })).toBe("E-mail ou senha incorretos."));
test("erro desconhecido tem mensagem genérica", () =>
  expect(traduzirErroAuth({ code: "xyz" })).toBe("Não foi possível concluir agora. Tente de novo em instantes."));
test("caminhoSeguro recusa URLs externas", () => {
  expect(caminhoSeguro("https://mal.com")).toBe("/");
  expect(caminhoSeguro("//mal.com")).toBe("/");
  expect(caminhoSeguro("/perfil")).toBe("/perfil");
  expect(caminhoSeguro(undefined)).toBe("/");
});
