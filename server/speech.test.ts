import { describe, expect, it } from "vitest";
import { dividirTexto } from "./speech";

describe("narração em blocos", () => {
  it("divide textos longos em trechos de no máximo 500 caracteres sem perder palavras", () => {
    const original = `Abertura cinematográfica. ${"Esta é uma parte importante da sinopse completa e precisa ser narrada. ".repeat(30)} CTA final.`;
    const trechos = dividirTexto(original);

    expect(trechos.length).toBeGreaterThan(1);
    expect(trechos.every(trecho => Array.from(trecho).length <= 500)).toBe(true);
    expect(trechos.join(" ").replace(/\s+/g, " ").trim()).toBe(original.replace(/\s+/g, " ").trim());
  });
});
