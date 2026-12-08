import { describe, it, expect } from "vitest";
import { ehSessaoDeRecuperacao } from "@/lib/auth/recuperacao";

const agora = 1_800_000_000;

describe("ehSessaoDeRecuperacao", () => {
  it("sessão aberta pelo link de recuperação há pouco: sim", () => {
    expect(ehSessaoDeRecuperacao([{ method: "recovery", timestamp: agora - 60 }], agora)).toBe(true);
  });
  it("link de e-mail (GoTrue registra recuperação como otp): sim", () => {
    expect(ehSessaoDeRecuperacao([{ method: "otp", timestamp: agora - 30 }], agora)).toBe(true);
  });
  it("login por senha: não", () => {
    expect(ehSessaoDeRecuperacao([{ method: "password", timestamp: agora - 60 }], agora)).toBe(false);
  });
  it("recuperação há mais de 15 minutos: não", () => {
    expect(ehSessaoDeRecuperacao([{ method: "recovery", timestamp: agora - 901 }], agora)).toBe(false);
  });
  it("login social ou confirmação de cadastro: não", () => {
    expect(ehSessaoDeRecuperacao([{ method: "oauth", timestamp: agora }, { method: "email/signup", timestamp: agora }], agora)).toBe(false);
  });
  it("sem amr ou formato de texto: não quebra", () => {
    expect(ehSessaoDeRecuperacao(undefined, agora)).toBe(false);
    expect(ehSessaoDeRecuperacao(["recovery"], agora)).toBe(false);
  });
});
