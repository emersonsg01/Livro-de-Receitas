import { describe, expect, it, test } from "vitest";
import { temIdadeMinima, perfilSchema, senhaSchema, MSG_IDADE, hojeLocal } from "@/lib/perfil/validacao";

test("13 anos exatamente hoje é aceito", () => expect(temIdadeMinima("2013-12-07", "2026-12-07")).toBe(true));
test("faltando um dia é bloqueado", () => expect(temIdadeMinima("2013-12-08", "2026-12-07")).toBe(false));
test("nascido em 29/02 completa 13 em 01/03 de ano não bissexto", () => {
  expect(temIdadeMinima("2012-02-29", "2025-02-28")).toBe(false);
  expect(temIdadeMinima("2012-02-29", "2025-03-01")).toBe(true);
});
test("data inválida é bloqueada", () => expect(temIdadeMinima("2010-13-40", "2026-12-07")).toBe(false));

const valido = { nome: "Ana", sobrenome: "Souza", dataNascimento: "2000-01-01", paisCodigo: "BR", estado: "MG", cidade: "Belo Horizonte" };
test("schema aceita perfil completo", () => expect(perfilSchema.safeParse(valido).success).toBe(true));
test("schema exige todos os campos", () => {
  expect(perfilSchema.safeParse({ ...valido, sobrenome: "  " }).success).toBe(false);
  expect(perfilSchema.safeParse({ ...valido, cidade: "" }).success).toBe(false);
});
test("schema mostra a mensagem de idade", () => {
  const r = perfilSchema.safeParse({ ...valido, dataNascimento: "2024-01-01" });
  expect(r.success).toBe(false);
  expect(r.error?.issues[0].message).toBe(MSG_IDADE);
});
test("senha com menos de 8 caracteres é rejeitada", () => {
  const r = senhaSchema.safeParse("1234567");
  expect(r.success).toBe(false);
  expect(r.error?.issues[0].message).toBe("A senha precisa ter pelo menos 8 caracteres.");
});

describe("hojeLocal usa o fuso de referência (America/Sao_Paulo)", () => {
  it("01:00 UTC de 8/12 ainda é 7/12 no Brasil", () => {
    expect(hojeLocal(new Date("2026-12-08T01:00:00Z"))).toBe("2026-12-07");
  });
  it("03:00 UTC de 8/12 já é 8/12 no Brasil", () => {
    expect(hojeLocal(new Date("2026-12-08T03:00:00Z"))).toBe("2026-12-08");
  });
});
