import { and, desc, eq, like, lt, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { InsertUser, artesStreaming, placas, sessoes, usuarios, users } from "../drizzle/schema";
import { ENV } from './_core/env';

// The managed database closes a connection after about 340 seconds without
// traffic, and TCP keep-alive does not prevent it. Keep this pool when changing
// the file: it closes idle connections first, so a request after a quiet period
// does not pick up a connection the server already dropped.
const IDLE_TIMEOUT_MS = 240_000;
const CONNECTION_LOST_CODES = new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);

function isConnectionLost(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}

function isReadStatement(query: unknown): boolean {
  const sql = typeof query === "string" ? query : (query as { sql?: unknown } | null)?.sql;
  return typeof sql === "string" && /^\s*(select|show)\b/i.test(sql);
}

function createDb(uri: string) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS,
  });

  // Retry a read once on another connection when its connection was lost.
  // Writes are not retried: a lost connection cannot tell whether they applied.
  for (const method of ["query", "execute"] as const) {
    const run = pool[method].bind(pool) as (...args: unknown[]) => Promise<unknown>;
    const runWithRetry = async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (error) {
        if (!isReadStatement(args[0]) || !isConnectionLost(error)) throw error;
        return run(...args);
      }
    };
    Object.assign(pool, { [method]: runWithRetry });
  }

  return drizzle(pool);
}

let _db: ReturnType<typeof createDb> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = createDb(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível no momento.");
  return db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

/* ---------------------------------------------------------------------------
 * MAGO SUPREMO: application accounts
 * ------------------------------------------------------------------------- */

export async function getUsuarioPorNome(usuario: string) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(usuarios)
    .where(sql`lower(${usuarios.usuario}) = lower(${usuario})`)
    .limit(1);
  return rows[0];
}

export async function getUsuarioPorId(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, id)).limit(1);
  return rows[0];
}

export async function listarUsuarios(busca?: string) {
  const db = await requireDb();
  const term = busca?.trim();
  const query = db
    .select({
      id: usuarios.id,
      usuario: usuarios.usuario,
      nome: usuarios.nome,
      tipo: usuarios.tipo,
      bloqueado: usuarios.bloqueado,
      criado: usuarios.criado,
      whatsapp: usuarios.whatsapp,
    })
    .from(usuarios)
    .orderBy(desc(usuarios.criado));

  const rows = term
    ? await query.where(or(like(usuarios.usuario, `%${term}%`), like(usuarios.nome, `%${term}%`)))
    : await query;

  return rows;
}

export async function criarUsuario(data: {
  usuario: string;
  nome?: string | null;
  senhaHash: string;
  tipo: "admin" | "cliente" | "revendedor";
  whatsapp?: string | null;
}) {
  const db = await requireDb();
  const result = await db.insert(usuarios).values({
    usuario: data.usuario,
    nome: data.nome ?? null,
    senhaHash: data.senhaHash,
    tipo: data.tipo,
    whatsapp: data.whatsapp ?? null,
  });
  return Number((result as unknown as { insertId?: number }[])[0]?.insertId ?? 0);
}

export async function atualizarSenhaUsuario(id: number, senhaHash: string) {
  const db = await requireDb();
  await db.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, id));
}

export async function definirBloqueioUsuario(id: number, bloqueado: boolean) {
  const db = await requireDb();
  await db.update(usuarios).set({ bloqueado }).where(eq(usuarios.id, id));
}

export type MarcaUsuario = {
  logoData: string | null;
  logoAtiva: boolean;
  logoPosicao: string;
  logoTamanho: number;
  whatsapp?: string | null;
};

export async function getMarcaUsuario(usuarioId: number): Promise<MarcaUsuario> {
  if (!process.env.DATABASE_URL) {
    return { logoData: null, logoAtiva: true, logoPosicao: "inferior-direita", logoTamanho: 18, whatsapp: null };
  }
  const db = await requireDb();
  const rows = await db
    .select({
      logoData: usuarios.logoData,
      logoAtiva: usuarios.logoAtiva,
      logoPosicao: usuarios.logoPosicao,
      logoTamanho: usuarios.logoTamanho,
      whatsapp: usuarios.whatsapp,
    })
    .from(usuarios)
    .where(eq(usuarios.id, usuarioId))
    .limit(1);
  return rows[0] ?? { logoData: null, logoAtiva: true, logoPosicao: "inferior-direita", logoTamanho: 18, whatsapp: null };
}

export async function atualizarMarcaUsuario(usuarioId: number, marca: MarcaUsuario) {
  if (!process.env.DATABASE_URL) return;
  const db = await requireDb();
  await db.update(usuarios).set(marca).where(eq(usuarios.id, usuarioId));
}

export async function excluirUsuario(id: number) {
  const db = await requireDb();
  await db.delete(placas).where(eq(placas.usuarioId, id));
  await db.delete(sessoes).where(eq(sessoes.usuarioId, id));
  await db.delete(usuarios).where(eq(usuarios.id, id));
}

export async function contarUsuarios() {
  const db = await requireDb();
  const rows = await db.select({ total: sql<number>`count(*)` }).from(usuarios);
  return Number(rows[0]?.total ?? 0);
}

export async function contarRevendedores() {
  const db = await requireDb();
  const rows = await db.select({ total: sql<number>`count(*)` }).from(usuarios).where(eq(usuarios.tipo, "revendedor"));
  return Number(rows[0]?.total ?? 0);
}

export async function contarArtesStreaming() {
  return (await listarArtesStreaming()).length;
}

export async function listarArtesStreaming() {
  const db = await requireDb();
  const padrao = [
    { titulo: "SUA TV COMPLETA EM UM SÓ LUGAR", subtitulo: "Filmes, Séries, Futebol ao vivo", tema: "roxo" },
    { titulo: "FUTEBOL AO VIVO TODOS OS DIAS", subtitulo: "Brasileirão, Libertadores, Champions", tema: "verde" },
    { titulo: "FILMES E SÉRIES SEM TRAVAR", subtitulo: "Qualidade 4K", tema: "azul" },
    { titulo: "PROMOÇÃO DO MÊS", subtitulo: "Assine agora e ganhe desconto", tema: "amarelo" },
    { titulo: "SUA FAMÍLIA MERECE O MELHOR", subtitulo: "+10 mil canais", tema: "rosa" },
    { titulo: "ASSISTA DE QUALQUER LUGAR", subtitulo: "Celular, TV, Computador", tema: "laranja" },
    { titulo: "SÉRIES EM ALTA", subtitulo: "As séries mais assistidas do momento", tema: "roxo" },
    { titulo: "CANAIS PREMIUM LIBERADOS", subtitulo: "Esporte, Filmes, Notícias", tema: "azul" },
  ];
  const existentes = await db.select({ titulo: artesStreaming.titulo }).from(artesStreaming);
  const titulos = new Set(existentes.map(item => item.titulo));
  const faltantes = padrao.filter(item => !titulos.has(item.titulo));
  if (faltantes.length) await db.insert(artesStreaming).values(faltantes);
  return db.select().from(artesStreaming).where(eq(artesStreaming.ativo, true)).orderBy(artesStreaming.id);
}

/* ---------------------------------------------------------------------------
 * Sessions
 * ------------------------------------------------------------------------- */

export async function criarSessao(tokenHash: string, usuarioId: number, expiraEm: Date) {
  const db = await requireDb();
  await db.insert(sessoes).values({ tokenHash, usuarioId, expiraEm });
}

export async function buscarSessao(tokenHash: string) {
  const db = await requireDb();
  const rows = await db
    .select({
      id: sessoes.id,
      usuarioId: sessoes.usuarioId,
      expiraEm: sessoes.expiraEm,
      usuario: usuarios.usuario,
      nome: usuarios.nome,
      tipo: usuarios.tipo,
      bloqueado: usuarios.bloqueado,
      criado: usuarios.criado,
    })
    .from(sessoes)
    .innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId))
    .where(eq(sessoes.tokenHash, tokenHash))
    .limit(1);
  return rows[0];
}

export async function excluirSessao(tokenHash: string) {
  const db = await requireDb();
  await db.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash));
}

export async function limparSessoesExpiradas() {
  const db = await requireDb();
  await db.delete(sessoes).where(lt(sessoes.expiraEm, new Date()));
}

/* ---------------------------------------------------------------------------
 * Plaques
 * ------------------------------------------------------------------------- */

export type PlacaInput = {
  texto: string;
  fonte: string;
  cor: string;
  tamanho: string;
  fundo: string;
  filme?: string | null;
  sinopse?: string | null;
  poster?: string | null;
};

export async function criarPlaca(usuarioId: number, data: PlacaInput) {
  const db = await requireDb();
  const result = await db.insert(placas).values({
    usuarioId,
    texto: data.texto,
    fonte: data.fonte,
    cor: data.cor,
    tamanho: data.tamanho,
    fundo: data.fundo,
    filme: data.filme ?? null,
    sinopse: data.sinopse ?? null,
    poster: data.poster ?? null,
  });
  return Number((result as unknown as { insertId?: number }[])[0]?.insertId ?? 0);
}

export async function listarPlacasDoUsuario(usuarioId: number) {
  if (!process.env.DATABASE_URL) return [];
  const db = await requireDb();
  return db
    .select()
    .from(placas)
    .where(eq(placas.usuarioId, usuarioId))
    .orderBy(desc(placas.criado))
    .limit(200);
}

export async function listarTodasPlacas(busca?: string) {
  const db = await requireDb();
  const term = busca?.trim();
  const base = db
    .select({
      id: placas.id,
      usuarioId: placas.usuarioId,
      texto: placas.texto,
      fonte: placas.fonte,
      cor: placas.cor,
      tamanho: placas.tamanho,
      fundo: placas.fundo,
      filme: placas.filme,
      sinopse: placas.sinopse,
      poster: placas.poster,
      criado: placas.criado,
      usuario: usuarios.usuario,
      nome: usuarios.nome,
    })
    .from(placas)
    .innerJoin(usuarios, eq(usuarios.id, placas.usuarioId))
    .orderBy(desc(placas.criado))
    .limit(300);

  return term
    ? base.where(
        or(
          like(placas.texto, `%${term}%`),
          like(usuarios.usuario, `%${term}%`),
          like(placas.filme, `%${term}%`)
        )
      )
    : base;
}

export async function getPlaca(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(placas).where(eq(placas.id, id)).limit(1);
  return rows[0];
}

export async function excluirPlaca(id: number, usuarioId?: number) {
  const db = await requireDb();
  const condition = usuarioId === undefined ? eq(placas.id, id) : and(eq(placas.id, id), eq(placas.usuarioId, usuarioId));
  await db.delete(placas).where(condition);
}

export async function contarPlacas() {
  const db = await requireDb();
  const rows = await db.select({ total: sql<number>`count(*)` }).from(placas);
  return Number(rows[0]?.total ?? 0);
}
