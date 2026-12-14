import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { CookieOptions, Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { buscarSessao, contarUsuarios, criarSessao, criarUsuario, excluirSessao, getUsuarioPorNome } from "./db";
import type { Usuario } from "../drizzle/schema";

const scrypt = promisify(scryptCallback);

export const SESSION_COOKIE = "mago_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const KEY_LENGTH = 64;

/** Admin created automatically the first time the app runs on an empty database. */
export const ADMIN_PADRAO = { usuario: "admin", senha: "mago123" } as const;

export type UsuarioPublico = {
  id: number;
  usuario: string;
  nome: string | null;
  tipo: "admin" | "cliente" | "revendedor";
  bloqueado: boolean;
  criado: Date;
};

export function paraUsuarioPublico(usuario: Pick<Usuario, "id" | "usuario" | "nome" | "tipo" | "bloqueado" | "criado">): UsuarioPublico {
  return {
    id: usuario.id,
    usuario: usuario.usuario,
    nome: usuario.nome,
    tipo: usuario.tipo,
    bloqueado: usuario.bloqueado,
    criado: usuario.criado,
  };
}

export async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scrypt(senha, salt, KEY_LENGTH)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verificarSenha(senha: string, armazenada: string): Promise<boolean> {
  const [algoritmo, salt, hash] = armazenada.split("$");
  if (algoritmo !== "scrypt" || !salt || !hash) return false;
  const derived = (await scrypt(senha, salt, KEY_LENGTH)) as Buffer;
  const esperado = Buffer.from(hash, "hex");
  if (esperado.length !== derived.length) return false;
  return timingSafeEqual(derived, esperado);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function ehLocalhost(req: Request): boolean {
  const host = (req.headers.host ?? "").toLowerCase();
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}

/**
 * Preview is public HTTPS inside a cross-site iframe, so the session cookie
 * needs SameSite=None; Secure there. Plain HTTP local development keeps Lax.
 */
export function opcoesCookieSessao(req: Request): CookieOptions {
  if (ehLocalhost(req)) {
    return { httpOnly: true, path: "/", sameSite: "lax", secure: false, maxAge: SESSION_TTL_MS };
  }
  return { httpOnly: true, path: "/", sameSite: "none", secure: true, maxAge: SESSION_TTL_MS };
}

export async function criarSessaoParaUsuario(req: Request, res: Response, usuarioId: number): Promise<string> {
  const token = randomBytes(32).toString("hex");
  const expiraEm = new Date(Date.now() + SESSION_TTL_MS);
  await criarSessao(hashToken(token), usuarioId, expiraEm);
  res.cookie(SESSION_COOKIE, token, opcoesCookieSessao(req));
  return token;
}

export function encerrarSessaoCookie(req: Request, res: Response): void {
  const { maxAge: _maxAge, ...resto } = opcoesCookieSessao(req);
  res.clearCookie(SESSION_COOKIE, resto);
}

function tokenDaRequisicao(req: Request): string | null {
  // WebViews that block third-party cookies fall back to this header.
  const autorizacao = req.headers.authorization;
  if (typeof autorizacao === "string" && autorizacao.startsWith("Bearer ")) {
    const viaHeader = autorizacao.slice(7).trim();
    if (viaHeader) return viaHeader;
  }
  const header = req.headers.cookie;
  if (!header) return null;
  const parsed = parseCookie(header);
  return parsed[SESSION_COOKIE] ?? null;
}

/** Resolve the logged-in account from the session cookie (null when logged out). */
export async function obterUsuarioDaRequisicao(req: Request): Promise<UsuarioPublico | null> {
  try {
    const token = tokenDaRequisicao(req);
    if (!token) return null;
    const sessao = await buscarSessao(hashToken(token));
    if (!sessao) return null;
    if (new Date(sessao.expiraEm).getTime() < Date.now()) {
      await excluirSessao(hashToken(token));
      return null;
    }
    if (sessao.bloqueado) return null;
    return {
      id: sessao.usuarioId,
      usuario: sessao.usuario,
      nome: sessao.nome,
      tipo: sessao.tipo,
      bloqueado: sessao.bloqueado,
      criado: sessao.criado,
    };
  } catch (error) {
    console.warn("[Auth] Falha ao validar sessão:", error);
    return null;
  }
}

export async function sairDaSessao(req: Request): Promise<void> {
  const token = tokenDaRequisicao(req);
  if (token) await excluirSessao(hashToken(token));
}

let adminGarantido = false;

/**
 * Creates the default admin on a brand-new database. Never overwrites existing
 * accounts, so later password changes are preserved across restarts.
 */
export async function garantirAdminInicial(): Promise<void> {
  if (adminGarantido) return;
  try {
    const total = await contarUsuarios();
    if (total === 0) {
      const senhaHash = await hashSenha(ADMIN_PADRAO.senha);
      await criarUsuario({ usuario: ADMIN_PADRAO.usuario, nome: "Mago Supremo", senhaHash, tipo: "admin" });
      console.log(`[Auth] Admin padrão criado (${ADMIN_PADRAO.usuario} / ${ADMIN_PADRAO.senha})`);
    }
    adminGarantido = true;
  } catch (error) {
    console.warn("[Auth] Não foi possível garantir o admin inicial:", (error as Error).message);
  }
}

export async function autenticar(usuario: string, senha: string): Promise<{ erro?: string; conta?: Usuario }> {
  await garantirAdminInicial();
  const conta = await getUsuarioPorNome(usuario.trim());
  if (!conta) return { erro: "Usuário ou senha incorretos" };
  const senhaOk = await verificarSenha(senha, conta.senhaHash);
  if (!senhaOk) return { erro: "Usuário ou senha incorretos" };
  if (conta.bloqueado) return { erro: "Usuário bloqueado, fale com o admin" };
  return { conta };
}
