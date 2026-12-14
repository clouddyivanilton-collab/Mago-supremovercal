import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { obterUsuarioDaRequisicao, type UsuarioPublico } from "../auth";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: UsuarioPublico | null;
};

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: UsuarioPublico | null = null;

  try {
    user = await obterUsuarioDaRequisicao(opts.req);
  } catch (error) {
    // Authentication is optional for public procedures.
    user = null;
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
