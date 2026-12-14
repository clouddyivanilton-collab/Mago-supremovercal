import { describe, expect, it } from "vitest";
import type { Request } from "express";
import { hashSenha, opcoesCookieSessao, verificarSenha } from "./auth";

function requisicao(host: string): Request {
  return { headers: { host } } as unknown as Request;
}

describe("senhas", () => {
  it("gera hash scrypt com salt e valida a senha correta", async () => {
    const hash = await hashSenha("mago123");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(hash.split("$")).toHaveLength(3);
    await expect(verificarSenha("mago123", hash)).resolves.toBe(true);
    await expect(verificarSenha("outra", hash)).resolves.toBe(false);
  });

  it("usa salts diferentes para a mesma senha", async () => {
    const [a, b] = await Promise.all([hashSenha("igual"), hashSenha("igual")]);
    expect(a).not.toBe(b);
    await expect(verificarSenha("igual", a)).resolves.toBe(true);
    await expect(verificarSenha("igual", b)).resolves.toBe(true);
  });

  it("rejeita hash malformado", async () => {
    await expect(verificarSenha("x", "texto-puro")).resolves.toBe(false);
  });
});

describe("cookie de sessão", () => {
  it("usa SameSite=None; Secure fora do localhost (Preview em iframe)", () => {
    const opcoes = opcoesCookieSessao(requisicao("magosupremo.manus.space"));
    expect(opcoes.sameSite).toBe("none");
    expect(opcoes.secure).toBe(true);
    expect(opcoes.httpOnly).toBe(true);
  });

  it("usa SameSite=Lax em HTTP local", () => {
    const opcoes = opcoesCookieSessao(requisicao("localhost:3000"));
    expect(opcoes.sameSite).toBe("lax");
    expect(opcoes.secure).toBe(false);
  });
});
