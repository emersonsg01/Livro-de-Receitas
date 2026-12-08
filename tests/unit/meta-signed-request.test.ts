import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { lerSignedRequest } from "@/lib/conta/meta";

const SEGREDO = "segredo-de-teste";
const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");

function assinar(payload: object, segredo = SEGREDO) {
  const corpo = b64url(JSON.stringify(payload));
  const sig = b64url(createHmac("sha256", segredo).update(corpo).digest());
  return `${sig}.${corpo}`;
}

describe("lerSignedRequest", () => {
  it("aceita assinatura válida e devolve o user_id", () => {
    const sr = assinar({ algorithm: "HMAC-SHA256", user_id: "1234567890", issued_at: 1 });
    expect(lerSignedRequest(sr, SEGREDO)).toEqual({ user_id: "1234567890" });
  });

  it("recusa assinatura feita com outro segredo", () => {
    expect(lerSignedRequest(assinar({ algorithm: "HMAC-SHA256", user_id: "1" }, "outro"), SEGREDO)).toBeNull();
  });

  it("recusa payload adulterado", () => {
    const [sig] = assinar({ algorithm: "HMAC-SHA256", user_id: "1" }).split(".");
    expect(lerSignedRequest(`${sig}.${b64url(JSON.stringify({ algorithm: "HMAC-SHA256", user_id: "2" }))}`, SEGREDO)).toBeNull();
  });

  it("recusa algoritmo diferente de HMAC-SHA256", () => {
    expect(lerSignedRequest(assinar({ algorithm: "none", user_id: "1" }), SEGREDO)).toBeNull();
  });

  it("recusa formato quebrado, base64 inválido e user_id ausente", () => {
    expect(lerSignedRequest("", SEGREDO)).toBeNull();
    expect(lerSignedRequest("semponto", SEGREDO)).toBeNull();
    expect(lerSignedRequest("a.b.c", SEGREDO)).toBeNull();
    expect(lerSignedRequest("@@@.%%%", SEGREDO)).toBeNull();
    expect(lerSignedRequest(assinar({ algorithm: "HMAC-SHA256" }), SEGREDO)).toBeNull();
    expect(lerSignedRequest(assinar({ algorithm: "HMAC-SHA256", user_id: "1" }), "")).toBeNull();
  });
});
