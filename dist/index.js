// server/_core/index.ts
import "dotenv/config";
import { createServer } from "http";

// server/_core/vite.ts
import express from "express";
import fs2 from "fs";
import { nanoid } from "nanoid";
import path2 from "path";
import { createServer as createViteServer } from "vite";

// vite.config.ts
import { jsxLocPlugin } from "@builder.io/vite-plugin-jsx-loc";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

// server/_core/publicConfig.ts
function publicPlatformConfig(env = process.env) {
  return {
    projectId: env.MANUS_PROJECT_ID ?? "",
    oauthPortalUrl: env.MANUS_OAUTH_PORTAL_URL ?? "",
    apiUrl: env.MANUS_API_URL ?? "",
    apiBrowserKey: env.MANUS_API_BROWSER_KEY ?? ""
  };
}
function publicPlatformScript(env = process.env) {
  const json2 = JSON.stringify(publicPlatformConfig(env)).replaceAll("<", "\\u003c");
  return `window.__MANUS_CONFIG__=${json2};`;
}

// vite.config.ts
var PROJECT_ROOT = import.meta.dirname;
var LOG_DIR = path.join(PROJECT_ROOT, ".manus-logs");
var MAX_LOG_SIZE_BYTES = 1 * 1024 * 1024;
var TRIM_TARGET_BYTES = Math.floor(MAX_LOG_SIZE_BYTES * 0.6);
function ensureLogDir() {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}
function trimLogFile(logPath, maxSize) {
  try {
    if (!fs.existsSync(logPath) || fs.statSync(logPath).size <= maxSize) {
      return;
    }
    const lines = fs.readFileSync(logPath, "utf-8").split("\n");
    const keptLines = [];
    let keptBytes = 0;
    const targetSize = TRIM_TARGET_BYTES;
    for (let i = lines.length - 1; i >= 0; i--) {
      const lineBytes = Buffer.byteLength(`${lines[i]}
`, "utf-8");
      if (keptBytes + lineBytes > targetSize) break;
      keptLines.unshift(lines[i]);
      keptBytes += lineBytes;
    }
    fs.writeFileSync(logPath, keptLines.join("\n"), "utf-8");
  } catch {
  }
}
function writeToLogFile(source, entries) {
  if (entries.length === 0) return;
  ensureLogDir();
  const logPath = path.join(LOG_DIR, `${source}.log`);
  const lines = entries.map((entry) => {
    const ts = (/* @__PURE__ */ new Date()).toISOString();
    return `[${ts}] ${JSON.stringify(entry)}`;
  });
  fs.appendFileSync(logPath, `${lines.join("\n")}
`, "utf-8");
  trimLogFile(logPath, MAX_LOG_SIZE_BYTES);
}
function vitePluginManusDebugCollector() {
  return {
    name: "manus-debug-collector",
    transformIndexHtml(html) {
      if (process.env.NODE_ENV === "production") {
        return html;
      }
      return {
        html,
        tags: [
          {
            tag: "script",
            attrs: {
              src: "/__manus__/debug-collector.js"
            },
            injectTo: "head"
          }
        ]
      };
    },
    configureServer(server) {
      server.middlewares.use("/__manus__/logs", (req, res, next) => {
        if (req.method !== "POST") {
          return next();
        }
        const handlePayload = (payload) => {
          if (payload.consoleLogs?.length > 0) {
            writeToLogFile("browserConsole", payload.consoleLogs);
          }
          if (payload.networkRequests?.length > 0) {
            writeToLogFile("networkRequests", payload.networkRequests);
          }
          if (payload.sessionEvents?.length > 0) {
            writeToLogFile("sessionReplay", payload.sessionEvents);
          }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ success: true }));
        };
        const reqBody = req.body;
        if (reqBody && typeof reqBody === "object") {
          try {
            handlePayload(reqBody);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
          return;
        }
        let body = "";
        req.on("data", (chunk) => {
          body += chunk.toString();
        });
        req.on("end", () => {
          try {
            const payload = JSON.parse(body);
            handlePayload(payload);
          } catch (e) {
            res.writeHead(400, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: String(e) }));
          }
        });
      });
    }
  };
}
function vitePluginPublicPlatformConfig() {
  return {
    name: "manus-public-platform-config",
    configureServer(server) {
      server.middlewares.use("/api/platform/config.js", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript");
        res.setHeader("Cache-Control", "no-store");
        res.end(publicPlatformScript());
      });
    },
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "api/platform/config.js", source: publicPlatformScript() });
    }
  };
}
var plugins = [vitePluginPublicPlatformConfig(), react(), tailwindcss(), jsxLocPlugin(), vitePluginManusDebugCollector()];
var vite_config_default = defineConfig({
  plugins,
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets")
    }
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true
  },
  server: {
    host: true,
    allowedHosts: [
      ".manuspre.computer",
      ".manus.computer",
      ".manus-asia.computer",
      ".manuscomputer.ai",
      ".manusvm.computer",
      "localhost",
      "127.0.0.1"
    ],
    fs: {
      strict: true,
      // Setting deny replaces Vite's defaults, so they are repeated here first. Then dotfiles, and the
      // browser debug logs: they can hold request data of the people testing the Preview.
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.*", "**/.manus-logs/**"]
    }
  }
});

// server/_core/vite.ts
async function setupVite(app, server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true
  };
  const vite = await createViteServer({
    ...vite_config_default,
    configFile: false,
    // Keep the file-serving limits of vite.config.ts; only the options above differ here.
    server: { ...vite_config_default.server, ...serverOptions },
    appType: "custom"
  });
  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    const url = req.originalUrl;
    try {
      const clientTemplate = path2.resolve(
        import.meta.dirname,
        "../..",
        "client",
        "index.html"
      );
      let template = await fs2.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/main.tsx"`,
        `src="/src/main.tsx?v=${nanoid()}"`
      );
      const page = await vite.transformIndexHtml(url, template);
      res.status(200).set({ "Content-Type": "text/html" }).end(page);
    } catch (e) {
      vite.ssrFixStacktrace(e);
      next(e);
    }
  });
}
function serveStatic(app) {
  const distPath = process.env.NODE_ENV === "development" ? path2.resolve(import.meta.dirname, "../..", "dist", "public") : path2.resolve(import.meta.dirname, "public");
  if (!fs2.existsSync(distPath)) {
    console.error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`
    );
  }
  app.use(express.static(distPath));
  app.get("/404", (_req, res) => {
    res.status(404).sendFile(path2.resolve(distPath, "index.html"));
  });
  app.use("*", (_req, res) => {
    res.sendFile(path2.resolve(distPath, "index.html"));
  });
}

// server/_core/apiApp.ts
import express2 from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";

// shared/const.ts
var COOKIE_NAME = "webdev_app_session";
var ONE_YEAR_MS = 1e3 * 60 * 60 * 24 * 365;
var AXIOS_TIMEOUT_MS = 3e4;
var OAUTH_STATE_COOKIE = "__Host-oauth_state";
var decodeOAuthState = (state) => {
  let decoded;
  try {
    decoded = atob(state);
  } catch {
    return { redirectUri: "" };
  }
  try {
    const parsed = JSON.parse(decoded);
    if (parsed && typeof parsed.redirectUri === "string") return parsed;
  } catch {
  }
  return { redirectUri: decoded };
};

// server/_core/oauth.ts
import { parse as parseCookieHeader2 } from "cookie";

// server/db.ts
import { and, desc, eq, like, lt, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";

// drizzle/schema.ts
import { boolean, int, mediumtext, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
var users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull()
});
var usuarios = mysqlTable("usuarios", {
  id: int("id").autoincrement().primaryKey(),
  usuario: varchar("usuario", { length: 64 }).notNull().unique(),
  nome: varchar("nome", { length: 120 }),
  senhaHash: varchar("senhaHash", { length: 255 }).notNull(),
  tipo: mysqlEnum("tipo", ["admin", "cliente", "revendedor"]).default("cliente").notNull(),
  bloqueado: boolean("bloqueado").default(false).notNull(),
  logoData: mediumtext("logoData"),
  logoAtiva: boolean("logoAtiva").default(true).notNull(),
  logoPosicao: varchar("logoPosicao", { length: 32 }).default("inferior-direita").notNull(),
  logoTamanho: int("logoTamanho").default(18).notNull(),
  whatsapp: varchar("whatsapp", { length: 32 }),
  criado: timestamp("criado").defaultNow().notNull(),
  atualizado: timestamp("atualizado").defaultNow().onUpdateNow().notNull()
});
var artesStreaming = mysqlTable("artesStreaming", {
  id: int("id").autoincrement().primaryKey(),
  titulo: varchar("titulo", { length: 160 }).notNull(),
  subtitulo: varchar("subtitulo", { length: 240 }).notNull(),
  tema: varchar("tema", { length: 32 }).notNull().default("roxo"),
  ativo: boolean("ativo").default(true).notNull(),
  criado: timestamp("criado").defaultNow().notNull()
});
var placas = mysqlTable("placas", {
  id: int("id").autoincrement().primaryKey(),
  usuarioId: int("usuarioId").notNull(),
  texto: text("texto").notNull(),
  fonte: varchar("fonte", { length: 40 }).notNull().default("Monoton"),
  cor: varchar("cor", { length: 20 }).notNull().default("amarelo"),
  tamanho: varchar("tamanho", { length: 20 }).notNull().default("medio"),
  fundo: varchar("fundo", { length: 20 }).notNull().default("preto"),
  filme: varchar("filme", { length: 200 }),
  sinopse: text("sinopse"),
  poster: varchar("poster", { length: 800 }),
  criado: timestamp("criado").defaultNow().notNull()
});
var sessoes = mysqlTable("sessoes", {
  id: int("id").autoincrement().primaryKey(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  usuarioId: int("usuarioId").notNull(),
  expiraEm: timestamp("expiraEm").notNull(),
  criado: timestamp("criado").defaultNow().notNull()
});

// server/_core/env.ts
var ENV = {
  get appId() {
    return process.env.MANUS_PROJECT_ID ?? "";
  },
  get cookieSecret() {
    return process.env.MANUS_JWT_SECRET ?? "";
  },
  get databaseUrl() {
    return process.env.DATABASE_URL ?? "";
  },
  get oAuthServerUrl() {
    return process.env.MANUS_OAUTH_API_URL ?? "";
  },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() {
    return process.env.OWNER_OPEN_ID ?? "";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  get forgeApiUrl() {
    return process.env.MANUS_API_URL ?? "";
  },
  get forgeApiKey() {
    return process.env.MANUS_API_KEY ?? "";
  }
};

// server/db.ts
var IDLE_TIMEOUT_MS = 24e4;
var CONNECTION_LOST_CODES = /* @__PURE__ */ new Set(["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE"]);
function isConnectionLost(error) {
  const code = error?.code;
  return typeof code === "string" && CONNECTION_LOST_CODES.has(code);
}
function isReadStatement(query) {
  const sql2 = typeof query === "string" ? query : query?.sql;
  return typeof sql2 === "string" && /^\s*(select|show)\b/i.test(sql2);
}
function createDb(uri) {
  const pool = mysql.createPool({
    uri,
    connectionLimit: 10,
    // mysql2 closes idle connections only when maxIdle is below connectionLimit.
    maxIdle: 5,
    idleTimeout: IDLE_TIMEOUT_MS
  });
  for (const method of ["query", "execute"]) {
    const run = pool[method].bind(pool);
    const runWithRetry = async (...args) => {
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
var _db = null;
async function getDb() {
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
async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indispon\xEDvel no momento.");
  return db;
}
async function upsertUser(user) {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    throw new Error("Database is not available");
  }
  try {
    const values = {
      openId: user.openId
    };
    const updateSet = {};
    const textFields = ["name", "email", "loginMethod"];
    const assignNullable = (field) => {
      const value = user[field];
      if (value === void 0) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== void 0) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== void 0) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = /* @__PURE__ */ new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = /* @__PURE__ */ new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}
async function getUserByOpenId(openId) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return void 0;
  }
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : void 0;
}
async function getUsuarioPorNome(usuario) {
  const db = await requireDb();
  const rows = await db.select().from(usuarios).where(sql`lower(${usuarios.usuario}) = lower(${usuario})`).limit(1);
  return rows[0];
}
async function getUsuarioPorId(id) {
  const db = await requireDb();
  const rows = await db.select().from(usuarios).where(eq(usuarios.id, id)).limit(1);
  return rows[0];
}
async function listarUsuarios(busca) {
  const db = await requireDb();
  const term = busca?.trim();
  const query = db.select({
    id: usuarios.id,
    usuario: usuarios.usuario,
    nome: usuarios.nome,
    tipo: usuarios.tipo,
    bloqueado: usuarios.bloqueado,
    criado: usuarios.criado,
    whatsapp: usuarios.whatsapp
  }).from(usuarios).orderBy(desc(usuarios.criado));
  const rows = term ? await query.where(or(like(usuarios.usuario, `%${term}%`), like(usuarios.nome, `%${term}%`))) : await query;
  return rows;
}
async function criarUsuario(data) {
  const db = await requireDb();
  const result = await db.insert(usuarios).values({
    usuario: data.usuario,
    nome: data.nome ?? null,
    senhaHash: data.senhaHash,
    tipo: data.tipo,
    whatsapp: data.whatsapp ?? null
  });
  return Number(result[0]?.insertId ?? 0);
}
async function atualizarSenhaUsuario(id, senhaHash) {
  const db = await requireDb();
  await db.update(usuarios).set({ senhaHash }).where(eq(usuarios.id, id));
}
async function definirBloqueioUsuario(id, bloqueado) {
  const db = await requireDb();
  await db.update(usuarios).set({ bloqueado }).where(eq(usuarios.id, id));
}
async function getMarcaUsuario(usuarioId) {
  const db = await requireDb();
  const rows = await db.select({
    logoData: usuarios.logoData,
    logoAtiva: usuarios.logoAtiva,
    logoPosicao: usuarios.logoPosicao,
    logoTamanho: usuarios.logoTamanho,
    whatsapp: usuarios.whatsapp
  }).from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  return rows[0] ?? { logoData: null, logoAtiva: true, logoPosicao: "inferior-direita", logoTamanho: 18, whatsapp: null };
}
async function atualizarMarcaUsuario(usuarioId, marca) {
  const db = await requireDb();
  await db.update(usuarios).set(marca).where(eq(usuarios.id, usuarioId));
}
async function excluirUsuario(id) {
  const db = await requireDb();
  await db.delete(placas).where(eq(placas.usuarioId, id));
  await db.delete(sessoes).where(eq(sessoes.usuarioId, id));
  await db.delete(usuarios).where(eq(usuarios.id, id));
}
async function contarUsuarios() {
  const db = await requireDb();
  const rows = await db.select({ total: sql`count(*)` }).from(usuarios);
  return Number(rows[0]?.total ?? 0);
}
async function contarRevendedores() {
  const db = await requireDb();
  const rows = await db.select({ total: sql`count(*)` }).from(usuarios).where(eq(usuarios.tipo, "revendedor"));
  return Number(rows[0]?.total ?? 0);
}
async function contarArtesStreaming() {
  return (await listarArtesStreaming()).length;
}
async function listarArtesStreaming() {
  const db = await requireDb();
  const padrao = [
    { titulo: "SUA TV COMPLETA EM UM S\xD3 LUGAR", subtitulo: "Filmes, S\xE9ries, Futebol ao vivo", tema: "roxo" },
    { titulo: "FUTEBOL AO VIVO TODOS OS DIAS", subtitulo: "Brasileir\xE3o, Libertadores, Champions", tema: "verde" },
    { titulo: "FILMES E S\xC9RIES SEM TRAVAR", subtitulo: "Qualidade 4K", tema: "azul" },
    { titulo: "PROMO\xC7\xC3O DO M\xCAS", subtitulo: "Assine agora e ganhe desconto", tema: "amarelo" },
    { titulo: "SUA FAM\xCDLIA MERECE O MELHOR", subtitulo: "+10 mil canais", tema: "rosa" },
    { titulo: "ASSISTA DE QUALQUER LUGAR", subtitulo: "Celular, TV, Computador", tema: "laranja" },
    { titulo: "S\xC9RIES EM ALTA", subtitulo: "As s\xE9ries mais assistidas do momento", tema: "roxo" },
    { titulo: "CANAIS PREMIUM LIBERADOS", subtitulo: "Esporte, Filmes, Not\xEDcias", tema: "azul" }
  ];
  const existentes = await db.select({ titulo: artesStreaming.titulo }).from(artesStreaming);
  const titulos = new Set(existentes.map((item) => item.titulo));
  const faltantes = padrao.filter((item) => !titulos.has(item.titulo));
  if (faltantes.length) await db.insert(artesStreaming).values(faltantes);
  return db.select().from(artesStreaming).where(eq(artesStreaming.ativo, true)).orderBy(artesStreaming.id);
}
async function criarSessao(tokenHash, usuarioId, expiraEm) {
  const db = await requireDb();
  await db.insert(sessoes).values({ tokenHash, usuarioId, expiraEm });
}
async function buscarSessao(tokenHash) {
  const db = await requireDb();
  const rows = await db.select({
    id: sessoes.id,
    usuarioId: sessoes.usuarioId,
    expiraEm: sessoes.expiraEm,
    usuario: usuarios.usuario,
    nome: usuarios.nome,
    tipo: usuarios.tipo,
    bloqueado: usuarios.bloqueado,
    criado: usuarios.criado
  }).from(sessoes).innerJoin(usuarios, eq(usuarios.id, sessoes.usuarioId)).where(eq(sessoes.tokenHash, tokenHash)).limit(1);
  return rows[0];
}
async function excluirSessao(tokenHash) {
  const db = await requireDb();
  await db.delete(sessoes).where(eq(sessoes.tokenHash, tokenHash));
}
async function criarPlaca(usuarioId, data) {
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
    poster: data.poster ?? null
  });
  return Number(result[0]?.insertId ?? 0);
}
async function listarPlacasDoUsuario(usuarioId) {
  const db = await requireDb();
  return db.select().from(placas).where(eq(placas.usuarioId, usuarioId)).orderBy(desc(placas.criado)).limit(200);
}
async function listarTodasPlacas(busca) {
  const db = await requireDb();
  const term = busca?.trim();
  const base = db.select({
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
    nome: usuarios.nome
  }).from(placas).innerJoin(usuarios, eq(usuarios.id, placas.usuarioId)).orderBy(desc(placas.criado)).limit(300);
  return term ? base.where(
    or(
      like(placas.texto, `%${term}%`),
      like(usuarios.usuario, `%${term}%`),
      like(placas.filme, `%${term}%`)
    )
  ) : base;
}
async function getPlaca(id) {
  const db = await requireDb();
  const rows = await db.select().from(placas).where(eq(placas.id, id)).limit(1);
  return rows[0];
}
async function excluirPlaca(id, usuarioId) {
  const db = await requireDb();
  const condition = usuarioId === void 0 ? eq(placas.id, id) : and(eq(placas.id, id), eq(placas.usuarioId, usuarioId));
  await db.delete(placas).where(condition);
}
async function contarPlacas() {
  const db = await requireDb();
  const rows = await db.select({ total: sql`count(*)` }).from(placas);
  return Number(rows[0]?.total ?? 0);
}

// server/_core/cookies.ts
function getSessionCookieOptions(_req) {
  return { httpOnly: true, path: "/", sameSite: "none", secure: true };
}

// shared/_core/errors.ts
var HttpError = class extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
    this.name = "HttpError";
  }
};
var ForbiddenError = (msg) => new HttpError(403, msg);

// server/_core/sdk.ts
import axios from "axios";
import { parse as parseCookieHeader } from "cookie";
import { SignJWT, jwtVerify } from "jose";
var isNonEmptyString = (value) => typeof value === "string" && value.length > 0;
var EXCHANGE_TOKEN_PATH = `/webdev.v1.WebDevAuthPublicService/ExchangeToken`;
var GET_USER_INFO_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfo`;
var GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;
var OAuthService = class {
  constructor(client) {
    this.client = client;
    console.log("[OAuth] Initialized with baseURL:", ENV.oAuthServerUrl);
    if (!ENV.oAuthServerUrl) {
      console.error(
        "[OAuth] ERROR: MANUS_OAUTH_API_URL is not configured! Set MANUS_OAUTH_API_URL environment variable."
      );
    }
  }
  decodeState(state) {
    return decodeOAuthState(state).redirectUri;
  }
  async getTokenByCode(code, state) {
    const payload = {
      clientId: ENV.appId,
      grantType: "authorization_code",
      code,
      redirectUri: this.decodeState(state)
    };
    const { data } = await this.client.post(
      EXCHANGE_TOKEN_PATH,
      payload
    );
    return data;
  }
  async getUserInfoByToken(token) {
    const { data } = await this.client.post(
      GET_USER_INFO_PATH,
      {
        accessToken: token.accessToken
      }
    );
    return data;
  }
};
var createOAuthHttpClient = () => axios.create({
  baseURL: ENV.oAuthServerUrl,
  timeout: AXIOS_TIMEOUT_MS
});
var SDKServer = class {
  client;
  oauthService;
  constructor(client = createOAuthHttpClient()) {
    this.client = client;
    this.oauthService = new OAuthService(this.client);
  }
  deriveLoginMethod(platforms, fallback) {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set(
      platforms.filter((p) => typeof p === "string")
    );
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }
  /**
   * Exchange OAuth authorization code for access token
   * @example
   * const tokenResponse = await sdk.exchangeCodeForToken(code, state);
   */
  async exchangeCodeForToken(code, state) {
    return this.oauthService.getTokenByCode(code, state);
  }
  /**
   * Get user information using access token
   * @example
   * const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
   */
  async getUserInfo(accessToken) {
    const data = await this.oauthService.getUserInfoByToken({
      accessToken
    });
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  parseCookies(cookieHeader) {
    if (!cookieHeader) {
      return /* @__PURE__ */ new Map();
    }
    const parsed = parseCookieHeader(cookieHeader);
    return new Map(Object.entries(parsed));
  }
  getSessionSecret() {
    const secret = ENV.cookieSecret;
    if (!secret) throw new Error("MANUS_JWT_SECRET is unavailable");
    return new TextEncoder().encode(secret);
  }
  /**
   * Create a session token for a Manus user openId
   * @example
   * const sessionToken = await sdk.createSessionToken(userInfo.openId);
   */
  async createSessionToken(openId, options = {}) {
    return this.signSession(
      {
        openId,
        appId: ENV.appId,
        name: options.name || ""
      },
      options
    );
  }
  async signSession(payload, options = {}) {
    const issuedAt = Date.now();
    const expiresInMs = options.expiresInMs ?? ONE_YEAR_MS;
    const expirationSeconds = Math.floor((issuedAt + expiresInMs) / 1e3);
    const secretKey = this.getSessionSecret();
    return new SignJWT({
      openId: payload.openId,
      appId: payload.appId,
      name: payload.name
    }).setProtectedHeader({ alg: "HS256", typ: "JWT" }).setIssuedAt(Math.floor(issuedAt / 1e3)).setExpirationTime(expirationSeconds).sign(secretKey);
  }
  async verifySession(cookieValue) {
    if (!cookieValue) {
      console.warn("[Auth] Missing session cookie");
      return null;
    }
    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"]
      });
      const { openId, appId, name } = payload;
      if (!isNonEmptyString(openId) || (!isNonEmptyString(appId) || appId !== ENV.appId) || typeof name !== "string") {
        console.warn("[Auth] Session payload missing required fields");
        return null;
      }
      return {
        openId,
        appId,
        name
      };
    } catch (error) {
      console.warn("[Auth] Session verification failed", String(error));
      return null;
    }
  }
  async getUserInfoWithJwt(jwtToken) {
    const payload = {
      jwtToken,
      projectId: ENV.appId
    };
    const { data } = await this.client.post(
      GET_USER_INFO_WITH_JWT_PATH,
      payload
    );
    const loginMethod = this.deriveLoginMethod(
      data?.platforms,
      data?.platform ?? data.platform ?? null
    );
    return {
      ...data,
      platform: loginMethod,
      loginMethod
    };
  }
  async authenticateRequest(req) {
    const cookies = this.parseCookies(req.headers.cookie);
    let sessionToken = cookies.get(COOKIE_NAME);
    if (!sessionToken && req.path.startsWith("/api/scheduled/")) {
      const ticket = cookies.get("app_session_id");
      const identity = await this.verifySession(ticket);
      if (identity?.openId.startsWith(CRON_OPEN_ID_PREFIX)) sessionToken = ticket;
    }
    if (!sessionToken) {
      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        sessionToken = authHeader.slice(7);
      }
    }
    const session = await this.verifySession(sessionToken);
    if (!session) {
      throw ForbiddenError("Invalid session cookie");
    }
    if (session.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
      const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
      const taskUid = userInfo.taskUid ?? null;
      if (!taskUid) {
        throw ForbiddenError("Cron session missing task_uid");
      }
      return buildCronUser(userInfo);
    }
    const sessionUserId = session.openId;
    const signedInAt = /* @__PURE__ */ new Date();
    let user = await getUserByOpenId(sessionUserId);
    if (!user) {
      try {
        const userInfo = await this.getUserInfoWithJwt(sessionToken ?? "");
        await upsertUser({
          openId: userInfo.openId,
          name: userInfo.name || null,
          email: userInfo.email ?? null,
          loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
          lastSignedIn: signedInAt
        });
        user = await getUserByOpenId(userInfo.openId);
      } catch (error) {
        console.error("[Auth] Failed to sync user from OAuth:", error);
        throw ForbiddenError("Failed to sync user info");
      }
    }
    if (!user) {
      throw ForbiddenError("User not found");
    }
    await upsertUser({
      openId: user.openId,
      lastSignedIn: signedInAt
    });
    return user;
  }
};
var CRON_OPEN_ID_PREFIX = "cron_";
function buildCronUser(userInfo) {
  const now = /* @__PURE__ */ new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
    taskUid: userInfo.taskUid ?? void 0,
    isCron: true
  };
}
var sdk = new SDKServer();

// server/_core/oauth.ts
function getQueryParam(req, key) {
  const value = req.query[key];
  return typeof value === "string" ? value : void 0;
}
function registerOAuthRoutes(app) {
  app.get("/api/oauth/callback", async (req, res) => {
    const code = getQueryParam(req, "code");
    const state = getQueryParam(req, "state");
    if (!code || !state) {
      res.status(400).json({ error: "code and state are required" });
      return;
    }
    const { nonce } = decodeOAuthState(state);
    const expectedNonce = parseCookieHeader2(req.headers.cookie ?? "")[OAUTH_STATE_COOKIE];
    if (!nonce || nonce !== expectedNonce) {
      res.status(403).json({ error: "invalid oauth state" });
      return;
    }
    res.clearCookie(OAUTH_STATE_COOKIE, { path: "/", secure: true, sameSite: "none" });
    try {
      const tokenResponse = await sdk.exchangeCodeForToken(code, state);
      const userInfo = await sdk.getUserInfo(tokenResponse.accessToken);
      if (!userInfo.openId) {
        res.status(400).json({ error: "openId missing from user info" });
        return;
      }
      await upsertUser({
        openId: userInfo.openId,
        name: userInfo.name || null,
        email: userInfo.email ?? null,
        loginMethod: userInfo.loginMethod ?? userInfo.platform ?? null,
        lastSignedIn: /* @__PURE__ */ new Date()
      });
      const sessionToken = await sdk.createSessionToken(userInfo.openId, {
        name: userInfo.name || "",
        expiresInMs: ONE_YEAR_MS
      });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/");
    } catch (error) {
      console.error("[OAuth] Callback failed", error instanceof Error ? error.message : "unknown error");
      res.status(500).json({ error: "OAuth callback failed" });
    }
  });
}

// server/routers.ts
import { TRPCError as TRPCError3 } from "@trpc/server";
import { z as z2 } from "zod";

// server/_core/systemRouter.ts
import { z } from "zod";

// server/_core/notification.ts
import { TRPCError } from "@trpc/server";
var TITLE_MAX_LENGTH = 1200;
var CONTENT_MAX_LENGTH = 2e4;
var trimValue = (value) => value.trim();
var isNonEmptyString2 = (value) => typeof value === "string" && value.trim().length > 0;
var buildEndpointUrl = (baseUrl) => {
  const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL(
    "webdevtoken.v1.WebDevService/SendNotification",
    normalizedBase
  ).toString();
};
var validatePayload = (input) => {
  if (!isNonEmptyString2(input.title)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification title is required."
    });
  }
  if (!isNonEmptyString2(input.content)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Notification content is required."
    });
  }
  const title = trimValue(input.title);
  const content = trimValue(input.content);
  if (title.length > TITLE_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification title must be at most ${TITLE_MAX_LENGTH} characters.`
    });
  }
  if (content.length > CONTENT_MAX_LENGTH) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Notification content must be at most ${CONTENT_MAX_LENGTH} characters.`
    });
  }
  return { title, content };
};
async function notifyOwner(payload) {
  const { title, content } = validatePayload(payload);
  if (!ENV.forgeApiUrl) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service URL is not configured."
    });
  }
  if (!ENV.forgeApiKey) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Notification service API key is not configured."
    });
  }
  const endpoint = buildEndpointUrl(ENV.forgeApiUrl);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Bearer ${ENV.forgeApiKey}`,
        "content-type": "application/json",
        "connect-protocol-version": "1"
      },
      body: JSON.stringify({ title, content })
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(
        `[Notification] Failed to notify owner (${response.status} ${response.statusText})${detail ? `: ${detail}` : ""}`
      );
      return false;
    }
    return true;
  } catch (error) {
    console.warn("[Notification] Error calling notification service:", error);
    return false;
  }
}

// server/_core/trpc.ts
import { initTRPC, TRPCError as TRPCError2 } from "@trpc/server";
import superjson from "superjson";
var UNAUTHED_ERR_MSG = "Fa\xE7a login para continuar (10001)";
var NOT_ADMIN_ERR_MSG = "Acesso restrito ao administrador (10002)";
var NOT_RESELLER_ERR_MSG = "Acesso restrito a revendedores (10003)";
var t = initTRPC.context().create({
  transformer: superjson
});
var router = t.router;
var publicProcedure = t.procedure;
var requireUser = t.middleware(async (opts) => {
  const { ctx, next } = opts;
  if (!ctx.user) {
    throw new TRPCError2({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  return next({
    ctx: {
      ...ctx,
      user: ctx.user
    }
  });
});
var protectedProcedure = t.procedure.use(requireUser);
var adminProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.tipo !== "admin") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);
var resellerProcedure = t.procedure.use(
  t.middleware(async (opts) => {
    const { ctx, next } = opts;
    if (!ctx.user || ctx.user.tipo !== "revendedor") {
      throw new TRPCError2({ code: "FORBIDDEN", message: NOT_RESELLER_ERR_MSG });
    }
    return next({
      ctx: {
        ...ctx,
        user: ctx.user
      }
    });
  })
);

// server/_core/systemRouter.ts
var systemRouter = router({
  health: publicProcedure.input(
    z.object({
      timestamp: z.number().min(0, "timestamp cannot be negative")
    })
  ).query(() => ({
    ok: true
  })),
  notifyOwner: adminProcedure.input(
    z.object({
      title: z.string().min(1, "title is required"),
      content: z.string().min(1, "content is required")
    })
  ).mutation(async ({ input }) => {
    const delivered = await notifyOwner(input);
    return {
      success: delivered
    };
  })
});

// server/auth.ts
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { parse as parseCookie } from "cookie";
var scrypt = promisify(scryptCallback);
var SESSION_COOKIE = "mago_session";
var SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
var KEY_LENGTH = 64;
var ADMIN_PADRAO = { usuario: "admin", senha: "mago123" };
async function hashSenha(senha) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(senha, salt, KEY_LENGTH);
  return `scrypt$${salt}$${derived.toString("hex")}`;
}
async function verificarSenha(senha, armazenada) {
  const [algoritmo, salt, hash] = armazenada.split("$");
  if (algoritmo !== "scrypt" || !salt || !hash) return false;
  const derived = await scrypt(senha, salt, KEY_LENGTH);
  const esperado = Buffer.from(hash, "hex");
  if (esperado.length !== derived.length) return false;
  return timingSafeEqual(derived, esperado);
}
function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}
function ehLocalhost(req) {
  const host = (req.headers.host ?? "").toLowerCase();
  return host.startsWith("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]");
}
function opcoesCookieSessao(req) {
  if (ehLocalhost(req)) {
    return { httpOnly: true, path: "/", sameSite: "lax", secure: false, maxAge: SESSION_TTL_MS };
  }
  return { httpOnly: true, path: "/", sameSite: "none", secure: true, maxAge: SESSION_TTL_MS };
}
async function criarSessaoParaUsuario(req, res, usuarioId) {
  const token = randomBytes(32).toString("hex");
  const expiraEm = new Date(Date.now() + SESSION_TTL_MS);
  await criarSessao(hashToken(token), usuarioId, expiraEm);
  res.cookie(SESSION_COOKIE, token, opcoesCookieSessao(req));
  return token;
}
function encerrarSessaoCookie(req, res) {
  const { maxAge: _maxAge, ...resto } = opcoesCookieSessao(req);
  res.clearCookie(SESSION_COOKIE, resto);
}
function tokenDaRequisicao(req) {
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
async function obterUsuarioDaRequisicao(req) {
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
      criado: sessao.criado
    };
  } catch (error) {
    console.warn("[Auth] Falha ao validar sess\xE3o:", error);
    return null;
  }
}
async function sairDaSessao(req) {
  const token = tokenDaRequisicao(req);
  if (token) await excluirSessao(hashToken(token));
}
var adminGarantido = false;
async function garantirAdminInicial() {
  if (adminGarantido) return;
  try {
    const total = await contarUsuarios();
    if (total === 0) {
      const senhaHash = await hashSenha(ADMIN_PADRAO.senha);
      await criarUsuario({ usuario: ADMIN_PADRAO.usuario, nome: "Mago Supremo", senhaHash, tipo: "admin" });
      console.log(`[Auth] Admin padr\xE3o criado (${ADMIN_PADRAO.usuario} / ${ADMIN_PADRAO.senha})`);
    }
    adminGarantido = true;
  } catch (error) {
    console.warn("[Auth] N\xE3o foi poss\xEDvel garantir o admin inicial:", error.message);
  }
}
async function autenticar(usuario, senha) {
  await garantirAdminInicial();
  const conta = await getUsuarioPorNome(usuario.trim());
  if (!conta) return { erro: "Usu\xE1rio ou senha incorretos" };
  const senhaOk = await verificarSenha(senha, conta.senhaHash);
  if (!senhaOk) return { erro: "Usu\xE1rio ou senha incorretos" };
  if (conta.bloqueado) return { erro: "Usu\xE1rio bloqueado, fale com o admin" };
  return { conta };
}

// server/_core/llm.ts
var ensureArray = (value) => Array.isArray(value) ? value : [value];
var normalizeContentPart = (part) => {
  if (typeof part === "string") {
    return { type: "text", text: part };
  }
  if (part.type === "text") {
    return part;
  }
  if (part.type === "image_url") {
    return part;
  }
  if (part.type === "file_url") {
    return part;
  }
  throw new Error("Unsupported message content part");
};
var normalizeMessage = (message) => {
  const { role, name, tool_call_id } = message;
  if (role === "tool" || role === "function") {
    const content = ensureArray(message.content).map((part) => typeof part === "string" ? part : JSON.stringify(part)).join("\n");
    return {
      role,
      name,
      tool_call_id,
      content
    };
  }
  const contentParts = ensureArray(message.content).map(normalizeContentPart);
  if (contentParts.length === 1 && contentParts[0].type === "text") {
    return {
      role,
      name,
      content: contentParts[0].text
    };
  }
  return {
    role,
    name,
    content: contentParts
  };
};
var normalizeToolChoice = (toolChoice, tools) => {
  if (!toolChoice) return void 0;
  if (toolChoice === "none" || toolChoice === "auto") {
    return toolChoice;
  }
  if (toolChoice === "required") {
    if (!tools || tools.length === 0) {
      throw new Error(
        "tool_choice 'required' was provided but no tools were configured"
      );
    }
    if (tools.length > 1) {
      throw new Error(
        "tool_choice 'required' needs a single tool or specify the tool name explicitly"
      );
    }
    return {
      type: "function",
      function: { name: tools[0].function.name }
    };
  }
  if ("name" in toolChoice) {
    return {
      type: "function",
      function: { name: toolChoice.name }
    };
  }
  return toolChoice;
};
var platformApiBase = () => {
  if (!ENV.forgeApiUrl.trim()) throw new Error("MANUS_API_URL is not configured");
  return ENV.forgeApiUrl.replace(/\/$/, "");
};
var resolveApiUrl = () => `${platformApiBase()}/v1/chat/completions`;
var assertApiKey = () => {
  if (!ENV.forgeApiKey) {
    throw new Error("MANUS_API_KEY is not configured");
  }
};
var normalizeResponseFormat = ({
  responseFormat,
  response_format,
  outputSchema,
  output_schema
}) => {
  const explicitFormat = responseFormat || response_format;
  if (explicitFormat) {
    if (explicitFormat.type === "json_schema" && !explicitFormat.json_schema?.schema) {
      throw new Error(
        "responseFormat json_schema requires a defined schema object"
      );
    }
    return explicitFormat;
  }
  const schema = outputSchema || output_schema;
  if (!schema) return void 0;
  if (!schema.name || !schema.schema) {
    throw new Error("outputSchema requires both name and schema");
  }
  return {
    type: "json_schema",
    json_schema: {
      name: schema.name,
      schema: schema.schema,
      ...typeof schema.strict === "boolean" ? { strict: schema.strict } : {}
    }
  };
};
var RETRY_MAX_RETRIES = 4;
var RETRY_BASE_DELAY_MS = 500;
var RETRY_MAX_DELAY_MS = 3e4;
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
var parseRetryAfter = (value) => {
  if (!value) return void 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1e3);
  const at = Date.parse(value);
  return Number.isNaN(at) ? void 0 : Math.max(0, at - Date.now());
};
var computeBackoffDelay = (attempt, retryAfterMs) => {
  const cap = Math.min(RETRY_BASE_DELAY_MS * 2 ** attempt, RETRY_MAX_DELAY_MS);
  const jittered = cap / 2 + Math.random() * (cap / 2);
  return Math.min(Math.max(jittered, retryAfterMs ?? 0), RETRY_MAX_DELAY_MS);
};
var fetchWithBackoff = async (url, init) => {
  let lastError;
  for (let attempt = 0; attempt <= RETRY_MAX_RETRIES; attempt++) {
    try {
      const response = await fetch(url, init);
      if (response.ok || attempt === RETRY_MAX_RETRIES) {
        return response;
      }
      const retryAfterMs = parseRetryAfter(
        response.headers.get("retry-after")
      );
      try {
        await response.body?.cancel();
      } catch {
      }
      console.warn(
        `LLM request retry ${attempt + 1}/${RETRY_MAX_RETRIES} after status ${response.status}`
      );
      await sleep(computeBackoffDelay(attempt, retryAfterMs));
    } catch (error) {
      lastError = error;
      if (attempt === RETRY_MAX_RETRIES) throw error;
      console.warn(
        `LLM request retry ${attempt + 1}/${RETRY_MAX_RETRIES} after network error`
      );
      await sleep(computeBackoffDelay(attempt));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("LLM request failed after exhausting retries");
};
async function invokeLLM(params) {
  assertApiKey();
  const {
    messages,
    tools,
    toolChoice,
    tool_choice,
    outputSchema,
    output_schema,
    responseFormat,
    response_format,
    model,
    thinking,
    reasoning,
    maxTokens,
    max_tokens
  } = params;
  const payload = {
    messages: messages.map(normalizeMessage)
  };
  if (model) {
    payload.model = model;
  }
  if (tools && tools.length > 0) {
    payload.tools = tools;
  }
  const normalizedToolChoice = normalizeToolChoice(
    toolChoice || tool_choice,
    tools
  );
  if (normalizedToolChoice) {
    payload.tool_choice = normalizedToolChoice;
  }
  const resolvedMaxTokens = max_tokens ?? maxTokens;
  if (typeof resolvedMaxTokens === "number") {
    payload.max_tokens = resolvedMaxTokens;
  }
  if (thinking) {
    payload.thinking = thinking;
  }
  if (reasoning) {
    payload.reasoning = reasoning;
  }
  const normalizedResponseFormat = normalizeResponseFormat({
    responseFormat,
    response_format,
    outputSchema,
    output_schema
  });
  if (normalizedResponseFormat) {
    payload.response_format = normalizedResponseFormat;
  }
  const response = await fetchWithBackoff(resolveApiUrl(), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${ENV.forgeApiKey}`
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(
      `LLM invoke failed: ${response.status} ${response.statusText} \u2013 ${errorText}`
    );
  }
  return await response.json();
}

// server/localizacao.ts
var cache = /* @__PURE__ */ new Map();
var CACHE_TTL = 1e3 * 60 * 60 * 24;
var MODEL = "gemini-3.5-flash-lite";
function chaveCache(titulo, sinopse) {
  return `${titulo.trim().toLocaleLowerCase("pt-BR")}::${sinopse.trim().slice(0, 600)}`;
}
function textoDaResposta(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.map((parte) => parte && typeof parte === "object" && "text" in parte ? String(parte.text ?? "") : "").join("\n");
}
function parsearJson(texto) {
  const limpo = texto.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
  try {
    const valor = JSON.parse(limpo);
    if (typeof valor.titulo === "string" && typeof valor.sinopse === "string" && valor.titulo.trim() && valor.sinopse.trim()) {
      return { titulo: valor.titulo.trim(), sinopse: valor.sinopse.trim() };
    }
  } catch {
    const inicio = limpo.indexOf("{");
    const fim = limpo.lastIndexOf("}");
    if (inicio >= 0 && fim > inicio) {
      try {
        const valor = JSON.parse(limpo.slice(inicio, fim + 1));
        if (typeof valor.titulo === "string" && typeof valor.sinopse === "string" && valor.titulo.trim() && valor.sinopse.trim()) {
          return { titulo: valor.titulo.trim(), sinopse: valor.sinopse.trim() };
        }
      } catch {
      }
    }
  }
  return null;
}
async function localizarConteudo(titulo, sinopse) {
  const original = { titulo: titulo.trim(), sinopse: (sinopse ?? "Sinopse indispon\xEDvel.").trim() || "Sinopse indispon\xEDvel." };
  if (!original.titulo || !original.sinopse) return original;
  const chave = chaveCache(original.titulo, original.sinopse);
  const hit = cache.get(chave);
  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.value;
  try {
    const resposta = await invokeLLM({
      model: MODEL,
      maxTokens: 700,
      messages: [
        {
          role: "system",
          content: 'Voc\xEA localiza metadados de filmes e s\xE9ries para portugu\xEAs brasileiro. Preserve nomes pr\xF3prios e marcas, e preserve t\xEDtulos oficialmente mantidos em ingl\xEAs (por exemplo, Breaking Bad). Para t\xEDtulos descritivos e alternativas sem forma brasileira conhecida, traduza de modo natural para portugu\xEAs do Brasil; n\xE3o deixe o t\xEDtulo em ingl\xEAs por comodidade. Escreva uma sinopse natural em portugu\xEAs do Brasil, sem inventar fatos. Retorne exclusivamente JSON v\xE1lido no formato {"titulo":"...","sinopse":"..."}.'
        },
        {
          role: "user",
          content: `T\xEDtulo recebido: ${original.titulo}
Sinopse recebida: ${original.sinopse}`
        }
      ]
    });
    const localizado = parsearJson(textoDaResposta(resposta.choices?.[0]?.message?.content));
    if (localizado) {
      cache.set(chave, { at: Date.now(), value: localizado });
      if (cache.size > 500) cache.delete(cache.keys().next().value);
      return localizado;
    }
  } catch (error) {
    console.warn("[Localiza\xE7\xE3o] tradu\xE7\xE3o pt-BR indispon\xEDvel; mantendo fonte original:", error.message);
  }
  return original;
}
function traduzirGeneroPt(genero) {
  const mapa = {
    action: "A\xE7\xE3o",
    adventure: "Aventura",
    animation: "Anima\xE7\xE3o",
    biography: "Biografia",
    comedy: "Com\xE9dia",
    crime: "Crime",
    documentary: "Document\xE1rio",
    drama: "Drama",
    family: "Fam\xEDlia",
    fantasy: "Fantasia",
    history: "Hist\xF3ria",
    horror: "Terror",
    music: "M\xFAsica",
    musical: "Musical",
    mystery: "Mist\xE9rio",
    romance: "Romance",
    "sci-fi": "Fic\xE7\xE3o cient\xEDfica",
    "science fiction": "Fic\xE7\xE3o cient\xEDfica",
    "sci fi": "Fic\xE7\xE3o cient\xEDfica",
    sport: "Esporte",
    thriller: "Suspense",
    war: "Guerra",
    western: "Faroeste",
    "tv movie": "Filme de TV"
  };
  return mapa[genero.trim().toLowerCase()] ?? genero;
}

// server/filmes.ts
var UA = "MagoSupremo/1.0 (neon plaque app; contato: suporte@magosupremo.app)";
var cache2 = /* @__PURE__ */ new Map();
var CACHE_TTL2 = 1e3 * 60 * 60 * 6;
async function comCache(chave, fn) {
  const hit = cache2.get(chave);
  if (hit && Date.now() - hit.at < CACHE_TTL2) return hit.value;
  const value = await fn();
  cache2.set(chave, { at: Date.now(), value });
  if (cache2.size > 300) {
    const maisAntiga = [...cache2.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (maisAntiga) cache2.delete(maisAntiga[0]);
  }
  return value;
}
function proxied(url) {
  if (!url) return null;
  return `/api/poster?u=${encodeURIComponent(url)}`;
}
function normalizar(texto) {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
async function pegarJson(url, timeoutMs = 12e3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
function limparWiki(texto) {
  let t2 = texto;
  t2 = t2.replace(/<!--[\s\S]*?-->/g, "");
  t2 = t2.replace(/<ref[^>]*\/>/gi, "");
  t2 = t2.replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
  for (let i = 0; i < 6; i += 1) {
    const antes = t2;
    t2 = t2.replace(/\{\{[^{}]*\}\}/g, "");
    if (antes === t2) break;
  }
  t2 = t2.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1");
  t2 = t2.replace(/\[https?:\/\/[^\s\]]+\s+([^\]]+)\]/g, "$1");
  t2 = t2.replace(/\[https?:\/\/[^\s\]]+\]/g, "");
  t2 = t2.replace(/'''/g, "").replace(/''/g, "");
  t2 = t2.replace(/<\/?[a-z][^>]*>/gi, "");
  t2 = t2.replace(/^\s*[*#:;]+\s*/gm, "");
  t2 = t2.replace(/[ \t]+/g, " ");
  t2 = t2.replace(/\n{3,}/g, "\n\n");
  return t2.trim();
}
function extrairSecao(wikitext, nomes) {
  const linhas = wikitext.split("\n");
  const partes = [];
  let capturando = false;
  let nivel = 0;
  for (const linha of linhas) {
    const titulo = linha.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
    if (titulo) {
      if (capturando && titulo[1].length <= nivel) break;
      if (!capturando && nomes.some((n) => normalizar(titulo[2]).includes(n))) {
        capturando = true;
        nivel = titulo[1].length;
        continue;
      }
    }
    if (capturando) partes.push(linha);
  }
  if (!partes.length) return null;
  const texto = limparWiki(partes.join("\n"));
  return texto.length > 60 ? texto : null;
}
function formatarDuracao(minutos) {
  if (!minutos || Number.isNaN(minutos)) return null;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h <= 0) return `${m} min`;
  return m > 0 ? `${h}h ${m}min` : `${h}h`;
}
function duracaoDeTexto(texto) {
  if (!texto) return null;
  const horas = texto.match(/(\d+)\s*h(?:oras?)?/i);
  const minutos = texto.match(/(\d+)\s*min/i);
  if (horas || minutos) return formatarDuracao(Number(horas?.[1] ?? 0) * 60 + Number(minutos?.[1] ?? 0));
  return null;
}
var GENEROS_PT = {
  action: "A\xE7\xE3o",
  adventure: "Aventura",
  animation: "Anima\xE7\xE3o",
  biography: "Biografia",
  comedy: "Com\xE9dia",
  crime: "Crime",
  documentary: "Document\xE1rio",
  drama: "Drama",
  family: "Fam\xEDlia",
  fantasy: "Fantasia",
  history: "Hist\xF3ria",
  horror: "Terror",
  music: "M\xFAsica",
  musical: "Musical",
  mystery: "Mist\xE9rio",
  romance: "Romance",
  "sci-fi": "Fic\xE7\xE3o cient\xEDfica",
  "science fiction": "Fic\xE7\xE3o cient\xEDfica",
  "sci fi": "Fic\xE7\xE3o cient\xEDfica",
  sport: "Esporte",
  thriller: "Suspense",
  war: "Guerra",
  western: "Faroeste",
  short: "Curta-metragem",
  "film-noir": "Noir",
  news: "Not\xEDcias",
  "tv movie": "Filme de TV"
};
function traduzirGenero(genero) {
  return GENEROS_PT[genero.trim().toLowerCase()] ?? genero;
}
async function buscarCandidatosWiki(query) {
  const url = new URL("https://pt.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query,
    srlimit: "8",
    srnamespace: "0",
    format: "json"
  }).toString();
  const dados = await pegarJson(url.toString());
  const resultados = dados?.query?.search ?? [];
  const candidatos = [];
  for (const item of resultados.slice(0, 6)) {
    try {
      const resumo = await pegarJson(
        `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.title.replace(/ /g, "_"))}`
      );
      if (!resumo || resumo.type === "disambiguation") continue;
      const descricao = resumo.description ?? "";
      const extract = resumo.extract ?? "";
      const pareceFilme = /filme/i.test(descricao) || / é (um|uma) filme/i.test(extract) || /filme de/i.test(extract.slice(0, 400));
      if (!pareceFilme) continue;
      const ano = (descricao.match(/\b(19|20)\d{2}\b/) ?? extract.match(/filme[^.]{0,60}?\b(19|20)\d{2}\b/))?.[0] ?? null;
      candidatos.push({
        titulo: resumo.title ?? item.title,
        descricao,
        ano,
        poster: proxied(resumo.originalimage?.source ?? resumo.thumbnail?.source),
        extract
      });
    } catch {
    }
  }
  return candidatos;
}
async function detalhesWiki(candidato) {
  const tituloPagina = limparTitulo(candidato.titulo);
  const paginaUrl = new URL("https://pt.wikipedia.org/w/api.php");
  paginaUrl.search = new URLSearchParams({
    action: "parse",
    page: candidato.titulo,
    prop: "wikitext",
    format: "json",
    formatversion: "2",
    redirects: "1"
  }).toString();
  let wikitext = "";
  try {
    const dados = await pegarJson(paginaUrl.toString());
    wikitext = dados?.parse?.wikitext ?? "";
  } catch {
    wikitext = "";
  }
  const texto = await textoPlano(candidato.titulo);
  const tituloPt = tituloEmPortugues(wikitext, (texto || candidato.extract).slice(0, 1600)) ?? tituloPagina;
  let imdb = wikitext.match(/tt\d{7,8}/)?.[0] ?? null;
  if (!imdb) {
    const campoImdb = wikitext.match(/\|\s*imdb_id\s*=\s*(\d{7,8})/i)?.[1];
    if (campoImdb) imdb = `tt${campoImdb}`;
  }
  if (!imdb) imdb = await imdbPorTitulo(tituloPagina);
  let meta = null;
  if (imdb) {
    try {
      const dados = await pegarJson(`https://v3-cinemeta.strem.io/meta/movie/${imdb}.json`);
      meta = dados?.meta ?? null;
    } catch {
      meta = null;
    }
  }
  const sinopseSecao = extrairSecao(texto || wikitext, ["sinopse", "enredo", "trama", "historia"]);
  const sinopse = (sinopseSecao ?? candidato.extract ?? "").slice(0, 2600).trim();
  const generos = meta?.genres?.length ? meta.genres.map(traduzirGenero).slice(0, 4) : (() => {
    const generoWiki = wikitext.match(/\|\s*g[êe]nero\s*=\s*([^\n|]+)/i)?.[1];
    return generoWiki ? limparWiki(generoWiki).replace(/[\[\]]/g, "").split(/,\s*|\s+e\s+/).map((item) => item.trim()).filter(Boolean).slice(0, 4) : [];
  })();
  const ano = anoDoArtigo(wikitext, candidato) ?? meta?.year ?? null;
  const duracao2 = duracaoDeTexto(meta?.runtime ?? null) ?? duracaoDeTexto(wikitext.match(/\|\s*dura[çc][ãa]o\s*=\s*([^\n]+)/i)?.[1] ?? null);
  const elencoTexto = wikitext.match(/\|\s*(?:elenco|elenco_principal|protagonistas)\s*=\s*([^\n]+)/i)?.[1] ?? "";
  const elenco = elencoTexto ? limparWiki(elencoTexto).split(/,|;|\n/).map((item) => item.trim()).filter(Boolean).slice(0, 8) : [];
  return {
    id: imdb ?? candidato.titulo,
    titulo: tituloPt,
    tituloOriginal: meta?.name && normalizar(meta.name) !== normalizar(tituloPt) ? meta.name : null,
    ano,
    duracao: duracao2,
    nota: meta?.imdbRating ?? null,
    generos,
    sinopse: sinopse || "Sinopse indispon\xEDvel.",
    poster: candidato.poster ?? proxied(meta?.poster ?? null),
    backdrop: proxied(meta?.background ?? null),
    cenas: meta?.background ? [proxied(meta.background)].filter(Boolean) : [],
    trailer: meta?.trailers?.[0]?.source ?? null,
    elenco: (meta?.cast ?? meta?.actors ?? elenco).map((item) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (meta?.cast ?? []).slice(0, 9).map((item) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxied(item?.image ?? item?.profile ?? null)
    })).filter((item) => item.nome),
    pagina: candidato.titulo,
    fonte: "Wikip\xE9dia (pt)"
  };
}
function limparTitulo(titulo) {
  return titulo.replace(/\s*\((?:filme|longa|filme de)[^)]*\)\s*$/i, "").trim() || titulo;
}
function tituloEmPortugues(wikitext, extract) {
  const cabecalho = wikitext.replace(/<ref[\s\S]*?<\/ref>/gi, "").slice(0, 6e3);
  const campo = (nome) => {
    const bruto = cabecalho.match(new RegExp(`\\|\\s*${nome}\\s*=\\s*([^\\n|]+)`, "i"))?.[1];
    const limpo = bruto ? limparWiki(bruto).replace(/^["'“”]+|["'“”]+$/g, "").trim() : "";
    return limpo.length > 1 && limpo.length < 90 ? limpo : null;
  };
  const doLead = (marcador) => extract.match(new RegExp(`\\b(?:${marcador}):\\s*([^;)]+)`, "i"))?.[1]?.trim() ?? null;
  return doLead("bra|br") ?? campo("t[\xEDi]tulo-(?:brasil|bra|br)") ?? doLead("prt|por") ?? campo("t[\xEDi]tulo-(?:prt|pt|por)") ?? campo("t[\xEDi]tulo") ?? campo("nome");
}
function anoDoArtigo(wikitext, candidato) {
  const lancamento = wikitext.match(/\|\s*lan[çc]amento\s*=\s*([^\n]+)/i)?.[1] ?? "";
  const doInfobox = lancamento.match(/\b(19|20)\d{2}\b/)?.[0];
  if (doInfobox) return doInfobox;
  const campoAno = wikitext.match(/\|\s*ano\s*=\s*((?:19|20)\d{2})/i)?.[1];
  if (campoAno) return campoAno;
  const doTexto = candidato.extract.match(/\b(19|20)\d{2}\b/)?.[0];
  return doTexto ?? candidato.ano;
}
var cacheImdb = /* @__PURE__ */ new Map();
var cacheTextoPlano = /* @__PURE__ */ new Map();
async function textoPlano(titulo) {
  const emCache = cacheTextoPlano.get(titulo);
  if (emCache !== void 0) return emCache;
  try {
    const url = new URL("https://pt.wikipedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      prop: "extracts",
      explaintext: "1",
      exsectionformat: "wiki",
      redirects: "1",
      titles: titulo,
      format: "json",
      formatversion: "2"
    }).toString();
    const dados = await pegarJson(url.toString());
    const texto = dados?.query?.pages?.[0]?.extract ?? "";
    cacheTextoPlano.set(titulo, texto);
    return texto;
  } catch {
    cacheTextoPlano.set(titulo, "");
    return "";
  }
}
async function imdbPorTitulo(titulo) {
  const chave = normalizar(titulo);
  if (cacheImdb.has(chave)) return cacheImdb.get(chave) ?? null;
  try {
    const dados = await pegarJson(
      `https://v3-cinemeta.strem.io/catalog/movie/top/search=${encodeURIComponent(titulo)}.json`
    );
    const metas = dados?.metas ?? [];
    const alvo = normalizar(titulo);
    const escolhido = metas.find((m) => normalizar(m.name ?? "") === alvo) ?? metas.find((m) => normalizar(m.name ?? "").includes(alvo) || alvo.includes(normalizar(m.name ?? ""))) ?? metas[0] ?? null;
    const id = escolhido?.id ?? null;
    cacheImdb.set(chave, id);
    return id;
  } catch {
    cacheImdb.set(chave, null);
    return null;
  }
}
async function buscarNaWiki(query) {
  let candidatos = await buscarCandidatosWiki(query);
  if (!candidatos.length) candidatos = await buscarCandidatosWiki(`${query} filme`);
  if (!candidatos.length) return { encontrado: false, filme: null, alternativas: [] };
  const alvo = normalizar(query);
  const melhor = candidatos.find((c) => normalizar(c.titulo) === alvo) ?? candidatos.find((c) => normalizar(c.titulo).startsWith(alvo) || alvo.startsWith(normalizar(c.titulo))) ?? candidatos[0];
  const filme = await detalhesWiki(melhor);
  const alternativas = await Promise.all(candidatos.filter((c) => c.titulo !== melhor.titulo).slice(0, 5).map(async (c) => ({
    pagina: c.titulo,
    titulo: (await localizarConteudo(limparTitulo(c.titulo), "Sinopse indispon\xEDvel.")).titulo,
    ano: c.ano,
    poster: c.poster
  })));
  return {
    encontrado: true,
    filme,
    alternativas
  };
}
async function buscarNoImdb(query) {
  const dados = await pegarJson(
    `https://v3-cinemeta.strem.io/catalog/movie/top/search=${encodeURIComponent(query)}.json`
  );
  const metas = dados?.metas ?? [];
  if (!metas.length) return { encontrado: false, filme: null, alternativas: [] };
  const filme = await filmeDoImdb(metas[0].id);
  if (!filme) return { encontrado: false, filme: null, alternativas: [] };
  const alternativas = await Promise.all(metas.slice(1, 6).map(async (x) => ({
    pagina: x.id,
    titulo: (await localizarConteudo(String(x.name ?? x.id), "Sinopse indispon\xEDvel.")).titulo,
    ano: x.releaseInfo ?? null,
    poster: proxied(`https://images.metahub.space/poster/small/${x.id}/img`)
  })));
  return {
    encontrado: true,
    filme,
    alternativas
  };
}
async function filmeDoImdb(imdbId) {
  const meta = await pegarJson(`https://v3-cinemeta.strem.io/meta/movie/${imdbId}.json`);
  const m = meta?.meta;
  if (!m) return null;
  const id = m.imdb_id ?? imdbId;
  const localizado = await localizarConteudo(String(m.name ?? imdbId), m.description ?? "Sinopse indispon\xEDvel.");
  return {
    id,
    titulo: localizado.titulo,
    tituloOriginal: localizado.titulo !== m.name ? m.name : null,
    ano: m.year ?? null,
    duracao: duracaoDeTexto(m.runtime ?? null),
    nota: m.imdbRating ?? null,
    generos: (m.genres ?? []).map(traduzirGenero).slice(0, 4),
    sinopse: localizado.sinopse,
    poster: proxied(`https://images.metahub.space/poster/medium/${id}/img`),
    backdrop: proxied(`https://images.metahub.space/background/medium/${id}/img`),
    cenas: [proxied(`https://images.metahub.space/background/medium/${id}/img`)].filter(Boolean),
    trailer: m.trailers?.[0]?.source ?? null,
    elenco: (m.cast ?? m.actors ?? []).map((item) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (m.cast ?? []).slice(0, 9).map((item) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxied(item?.image ?? item?.profile ?? null)
    })).filter((item) => item.nome),
    pagina: id,
    fonte: "IMDb"
  };
}
async function buscarNoTmdb(query, apiKey) {
  const base = "https://api.themoviedb.org/3";
  const busca = await pegarJson(
    `${base}/search/movie?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&include_adult=false&query=${encodeURIComponent(query)}`
  );
  const resultados = busca?.results ?? [];
  if (!resultados.length) return null;
  const escolhido = resultados[0];
  const detalhes2 = await pegarJson(
    `${base}/movie/${escolhido.id}?api_key=${encodeURIComponent(apiKey)}&language=pt-BR&append_to_response=videos,credits,recommendations,reviews,images&include_image_language=pt,null`
  );
  const trailer = (detalhes2?.videos?.results ?? []).find(
    (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
  );
  const semelhantes = await Promise.all((detalhes2?.recommendations?.results ?? []).slice(0, 3).map(async (item) => ({
    titulo: (await localizarConteudo(String(item.title ?? item.original_title ?? "Sugest\xE3o"), "Sinopse indispon\xEDvel.")).titulo,
    ano: (item.release_date ?? "").slice(0, 4) || null,
    poster: proxied(item.poster_path ? `https://image.tmdb.org/t/p/w342${item.poster_path}` : null),
    pagina: String(item.id)
  })));
  const alternativas = await Promise.all(resultados.slice(1, 6).map(async (r) => ({
    pagina: String(r.id),
    titulo: (await localizarConteudo(String(r.title ?? r.original_title ?? "Resultado"), "Sinopse indispon\xEDvel.")).titulo,
    ano: (r.release_date ?? "").slice(0, 4) || null,
    poster: proxied(r.poster_path ? `https://image.tmdb.org/t/p/w200${r.poster_path}` : null)
  })));
  return {
    encontrado: true,
    filme: {
      id: String(detalhes2.id),
      titulo: detalhes2.title ?? escolhido.title,
      tituloOriginal: detalhes2.original_title && detalhes2.original_title !== detalhes2.title ? detalhes2.original_title : null,
      ano: (detalhes2.release_date ?? "").slice(0, 4) || null,
      duracao: formatarDuracao(detalhes2.runtime ?? null),
      nota: detalhes2.vote_average ? Number(detalhes2.vote_average).toFixed(1) : null,
      generos: (detalhes2.genres ?? []).map((g) => g.name).slice(0, 4),
      sinopse: detalhes2.overview || "Sinopse indispon\xEDvel.",
      poster: proxied(detalhes2.poster_path ? `https://image.tmdb.org/t/p/w500${detalhes2.poster_path}` : null),
      backdrop: proxied(detalhes2.backdrop_path ? `https://image.tmdb.org/t/p/w1280${detalhes2.backdrop_path}` : null),
      cenas: (detalhes2.images?.backdrops ?? []).slice(0, 5).map((item) => proxied(`https://image.tmdb.org/t/p/w1280${item.file_path}`)).filter(Boolean),
      trailer: trailer?.key ?? null,
      elenco: (detalhes2.credits?.cast ?? []).map((item) => item.name).filter(Boolean).slice(0, 8),
      elencoDetalhado: (detalhes2.credits?.cast ?? []).slice(0, 9).map((item) => ({
        nome: item.name,
        personagem: item.character ?? null,
        foto: proxied(item.profile_path ? `https://image.tmdb.org/t/p/w185${item.profile_path}` : null)
      })),
      avaliacoes: (detalhes2.reviews?.results ?? []).slice(0, 3).map((item) => ({
        nome: item.author ?? "Usu\xE1rio",
        data: item.created_at ? new Date(item.created_at).toLocaleDateString("pt-BR") : null,
        nota: item.author_details?.rating ?? null,
        texto: String(item.content ?? "").replace(/\s+/g, " ").slice(0, 220)
      })),
      semelhantes,
      pagina: String(detalhes2.id),
      fonte: "TMDB"
    },
    alternativas
  };
}
async function buscarFilme(query) {
  const termo = query.trim();
  if (!termo) return { encontrado: false, filme: null, alternativas: [] };
  return comCache(`busca:${normalizar(termo)}`, async () => {
    const tmdbKey = process.env.TMDB_API_KEY;
    if (tmdbKey) {
      try {
        const viaTmdb = await buscarNoTmdb(termo, tmdbKey);
        if (viaTmdb) return viaTmdb;
      } catch (error) {
        console.warn("[Filmes] TMDB falhou, usando Wikip\xE9dia:", error.message);
      }
    }
    try {
      const viaWiki = await buscarNaWiki(termo);
      if (viaWiki.encontrado) return viaWiki;
    } catch (error) {
      console.warn("[Filmes] Wikip\xE9dia falhou:", error.message);
    }
    try {
      return await buscarNoImdb(termo);
    } catch (error) {
      console.warn("[Filmes] IMDb falhou:", error.message);
      return { encontrado: false, filme: null, alternativas: [] };
    }
  });
}
async function filmePorPagina(pagina) {
  const chave = pagina.trim();
  if (!chave) return null;
  return comCache(`pagina:${chave}`, async () => {
    if (/^tt\d{7,8}$/.test(chave)) {
      return filmeDoImdb(chave);
    }
    if (/^\d+$/.test(chave) && process.env.TMDB_API_KEY) {
      const base = "https://api.themoviedb.org/3";
      const detalhes2 = await pegarJson(
        `${base}/movie/${chave}?api_key=${encodeURIComponent(process.env.TMDB_API_KEY)}&language=pt-BR&append_to_response=videos,credits,images&include_image_language=pt,null`
      );
      const trailer = (detalhes2?.videos?.results ?? []).find(
        (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
      );
      const backdropPath = detalhes2.backdrop_path ?? null;
      return {
        id: String(detalhes2.id),
        titulo: detalhes2.title,
        tituloOriginal: detalhes2.original_title,
        ano: (detalhes2.release_date ?? "").slice(0, 4) || null,
        duracao: formatarDuracao(detalhes2.runtime ?? null),
        nota: detalhes2.vote_average ? Number(detalhes2.vote_average).toFixed(1) : null,
        generos: (detalhes2.genres ?? []).map((g) => g.name),
        sinopse: detalhes2.overview || "Sinopse indispon\xEDvel.",
        poster: proxied(detalhes2.poster_path ? `https://image.tmdb.org/t/p/w500${detalhes2.poster_path}` : null),
        backdrop: proxied(backdropPath ? `https://image.tmdb.org/t/p/w1280${backdropPath}` : null),
        cenas: (detalhes2.images?.backdrops ?? []).slice(0, 5).map((item) => proxied(`https://image.tmdb.org/t/p/w1280${item.file_path}`)).filter(Boolean),
        trailer: trailer?.key ?? null,
        pagina: String(detalhes2.id),
        fonte: "TMDB"
      };
    }
    const candidatos = await buscarCandidatosWiki(chave);
    const candidato = candidatos.find((c) => normalizar(c.titulo) === normalizar(chave)) ?? candidatos[0];
    if (!candidato) return null;
    return detalhesWiki(candidato);
  });
}
var POSTER_HOSTS = /* @__PURE__ */ new Set(["upload.wikimedia.org", "images.metahub.space", "image.tmdb.org"]);

// server/series.ts
var UA2 = "MagoSupremo/1.0";
var cache3 = /* @__PURE__ */ new Map();
async function json(url) {
  const resposta = await fetch(url, { headers: { "User-Agent": UA2, Accept: "application/json" } });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  return resposta.json();
}
function proxy(url) {
  return url ? `/api/poster?u=${encodeURIComponent(url)}` : null;
}
function duracao(runtime) {
  if (typeof runtime !== "string") return null;
  const minutos = Number(runtime.match(/\d+/)?.[0] ?? 0);
  if (!minutos) return null;
  return minutos >= 60 ? `${Math.floor(minutos / 60)}h ${minutos % 60}min` : `${minutos} min`;
}
function normalizar2(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}
async function detalhes(id, fallback) {
  const resposta = await json(`https://v3-cinemeta.strem.io/meta/series/${encodeURIComponent(id)}.json`);
  const meta = resposta?.meta;
  if (!meta) return null;
  const videos = Array.isArray(meta.videos) ? meta.videos : [];
  const temporadasDoCatalogo = new Set(
    videos.map((video) => Number(video?.season)).filter((season) => Number.isFinite(season) && season > 0)
  );
  const temporadas = Number(meta.seasonCount ?? meta.seasons ?? temporadasDoCatalogo.size ?? 0) || null;
  const episodios = Number(meta.episodeCount ?? (videos.length || 0)) || null;
  const tituloOriginal = String(meta.name ?? fallback?.name ?? id);
  const localizado = await localizarConteudo(tituloOriginal, meta.description ?? "Sinopse indispon\xEDvel.");
  const semelhantes = await Promise.all(
    (meta.links ?? []).filter((item) => item?.name).slice(0, 3).map(async (item) => ({
      titulo: (await localizarConteudo(String(item.name), "Sinopse indispon\xEDvel.")).titulo,
      ano: item.year ?? null,
      poster: proxy(item.poster ?? null),
      pagina: item.id
    }))
  );
  return {
    id: meta.imdb_id ?? id,
    titulo: localizado.titulo,
    tituloOriginal: localizado.titulo !== tituloOriginal ? tituloOriginal : null,
    ano: meta.year ?? fallback?.releaseInfo?.slice?.(0, 4) ?? null,
    duracao: duracao(meta.runtime),
    nota: meta.imdbRating ? String(meta.imdbRating) : null,
    generos: (meta.genres ?? []).map(traduzirGeneroPt).slice(0, 4),
    sinopse: localizado.sinopse,
    poster: proxy(meta.poster ?? `https://images.metahub.space/poster/medium/${id}/img`),
    backdrop: proxy(meta.background),
    cenas: meta.background ? [proxy(meta.background)].filter(Boolean) : [],
    trailer: meta.trailers?.[0]?.source ?? null,
    elenco: (meta.cast ?? meta.actors ?? []).map((item) => typeof item === "string" ? item : item?.name).filter(Boolean).slice(0, 8),
    elencoDetalhado: (meta.cast ?? []).slice(0, 9).map((item) => ({
      nome: typeof item === "string" ? item : item?.name,
      personagem: item?.character ?? null,
      foto: proxy(item?.image ?? item?.profile ?? null)
    })).filter((item) => item.nome),
    semelhantes,
    pagina: id,
    fonte: "Cinemeta",
    temporadas,
    episodios
  };
}
async function buscarSerie(query) {
  const termo = query.trim();
  const chave = normalizar2(termo);
  const hit = cache3.get(chave);
  if (hit && Date.now() - hit.at < 6 * 60 * 60 * 1e3) return hit.value;
  try {
    const catalogo = await json(`https://v3-cinemeta.strem.io/catalog/series/top/search=${encodeURIComponent(termo)}.json`);
    const metas = catalogo?.metas ?? [];
    if (!metas.length) return { encontrado: false, filme: null, alternativas: [] };
    const alvo = metas.find((item) => normalizar2(item.name ?? "") === chave) ?? metas[0];
    const serie = await detalhes(alvo.id, alvo);
    if (!serie) return { encontrado: false, filme: null, alternativas: [] };
    const alternativas = await Promise.all(metas.slice(1, 6).map(async (item) => ({
      pagina: item.id,
      titulo: (await localizarConteudo(String(item.name ?? item.id), "Sinopse indispon\xEDvel.")).titulo,
      ano: item.releaseInfo?.slice?.(0, 4) ?? null,
      poster: proxy(item.poster ?? `https://images.metahub.space/poster/small/${item.id}/img`)
    })));
    const valor = {
      encontrado: true,
      filme: serie,
      alternativas
    };
    cache3.set(chave, { at: Date.now(), value: valor });
    return valor;
  } catch {
    return { encontrado: false, filme: null, alternativas: [] };
  }
}
async function seriePorPagina(pagina) {
  return detalhes(pagina);
}

// server/jogos.ts
var LIGAS = ["bra.1", "bra.copa_do_brasil", "eng.1", "esp.1", "ita.1", "ger.1", "fra.1", "arg.1", "usa.1", "uefa.champions"];
var cache4 = /* @__PURE__ */ new Map();
function dataBrasil(deslocamento = 0) {
  const agora = /* @__PURE__ */ new Date();
  agora.setUTCDate(agora.getUTCDate() + deslocamento);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}
function horaBrasil(valor) {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(valor));
}
async function buscarLiga(liga, data) {
  const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${liga}/scoreboard?dates=${data.replaceAll("-", "")}`;
  const resposta = await fetch(url, { headers: { "User-Agent": "MagoSupremo/1.0", Accept: "application/json" } });
  if (!resposta.ok) return [];
  const json2 = await resposta.json();
  return (json2.events ?? []).flatMap((evento) => {
    const competicao = evento.competitions?.[0];
    const times = competicao?.competitors ?? [];
    const mandante = times.find((time) => time.homeAway === "home")?.team;
    const visitante = times.find((time) => time.homeAway === "away")?.team;
    if (!mandante?.displayName || !visitante?.displayName || !evento.date) return [];
    return [{
      id: evento.id,
      liga,
      nomeLiga: evento.leagues?.[0]?.name ?? liga.toUpperCase(),
      mandante: mandante.displayName,
      visitante: visitante.displayName,
      abreviacaoMandante: mandante.abbreviation ?? mandante.displayName.slice(0, 3).toUpperCase(),
      abreviacaoVisitante: visitante.abbreviation ?? visitante.displayName.slice(0, 3).toUpperCase(),
      escudoMandante: mandante.logo ?? null,
      escudoVisitante: visitante.logo ?? null,
      inicio: evento.date,
      hora: horaBrasil(evento.date),
      estadio: competicao?.venue?.fullName ?? null,
      canal: competicao?.broadcasts?.flatMap((item) => item.names ?? [])[0] ?? null
    }];
  });
}
async function buscarJogosDoDia() {
  const hoje = dataBrasil();
  const buscarData = async (data) => {
    const salvo = cache4.get(data);
    if (salvo && salvo.expira > Date.now()) return salvo.jogos;
    const resultados = await Promise.allSettled(LIGAS.map((liga) => buscarLiga(liga, data)));
    const jogos = resultados.flatMap((resultado) => resultado.status === "fulfilled" ? resultado.value : []).sort((a, b) => a.inicio.localeCompare(b.inicio)).filter((jogo, indice, lista) => lista.findIndex((item) => item.id === jogo.id) === indice).slice(0, 60);
    cache4.set(data, { expira: Date.now() + 15 * 6e4, jogos });
    return jogos;
  };
  const jogosHoje = await buscarData(hoje);
  if (jogosHoje.length) return { data: hoje, jogos: jogosHoje, fallback: false };
  const amanha = dataBrasil(1);
  return { data: amanha, jogos: await buscarData(amanha), fallback: true };
}

// server/speech.ts
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { promises as fs3 } from "node:fs";
import os from "node:os";
import path3 from "node:path";
var VOICE = "Fenrir";
var MAX_TRECHO = 500;
var sleep2 = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function baseApi() {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Servi\xE7o de voz indispon\xEDvel");
  return ENV.forgeApiUrl.replace(/\/$/, "");
}
async function respostaJson(url, init) {
  const resposta = await fetch(url, {
    ...init,
    headers: { authorization: `Bearer ${ENV.forgeApiKey}`, ...init.headers ?? {} }
  });
  const texto = await resposta.text();
  let json2 = {};
  try {
    json2 = texto ? JSON.parse(texto) : {};
  } catch {
  }
  if (!resposta.ok) throw new Error(`Servi\xE7o de voz retornou ${resposta.status}: ${texto.slice(0, 300)}`);
  return json2;
}
async function converterWavParaMp3(wav) {
  return new Promise((resolve, reject) => {
    const processo = spawn("ffmpeg", ["-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", "128k", "-f", "mp3", "pipe:1"]);
    const partes = [];
    let erro = "";
    processo.stdout.on("data", (parte) => partes.push(Buffer.from(parte)));
    processo.stderr.on("data", (parte) => {
      erro += String(parte);
    });
    processo.on("error", reject);
    processo.on("close", (codigo) => codigo === 0 ? resolve(Buffer.concat(partes)) : reject(new Error(erro || "Falha ao converter \xE1udio")));
    processo.stdin.end(wav);
  });
}
function dividirTexto(texto) {
  const trechos = [];
  let atual = "";
  for (const token of texto.trim().match(/\S+\s*/g) ?? []) {
    if (Array.from(token).length > MAX_TRECHO) {
      if (atual.trim()) trechos.push(atual.trim());
      atual = "";
      const caracteres = Array.from(token);
      for (let i = 0; i < caracteres.length; i += MAX_TRECHO) trechos.push(caracteres.slice(i, i + MAX_TRECHO).join("").trim());
      continue;
    }
    if (Array.from(atual + token).length > MAX_TRECHO) {
      if (atual.trim()) trechos.push(atual.trim());
      atual = token;
    } else atual += token;
  }
  if (atual.trim()) trechos.push(atual.trim());
  return trechos.filter(Boolean);
}
async function gerarTrechoWav(texto) {
  const api = baseApi();
  const corpo = {
    text: texto,
    voice: VOICE,
    language: "pt-BR",
    style: "cinematic, emotional, intense trailer voice-over"
  };
  const task = await respostaJson(`${api}/v1/audio/speech/tasks`, {
    method: "POST",
    headers: { "content-type": "application/json", "Idempotency-Key": `mago-${randomUUID()}` },
    body: JSON.stringify(corpo)
  });
  const id = String(task.id ?? "");
  if (!id) throw new Error("Servi\xE7o de voz n\xE3o retornou uma tarefa");
  let audioPath = "";
  for (let tentativa = 0; tentativa < 45; tentativa += 1) {
    await sleep2(tentativa === 0 ? 350 : 900);
    const status = await respostaJson(`${api}/v1/audio/speech/tasks/${encodeURIComponent(id)}`, { method: "GET" });
    const estado = String(status.status ?? "");
    if (estado === "succeeded") {
      audioPath = String(status.audio_path ?? "");
      break;
    }
    if (estado === "failed" || estado === "unknown") throw new Error("N\xE3o foi poss\xEDvel gerar a narra\xE7\xE3o agora");
  }
  if (!audioPath) throw new Error("A narra\xE7\xE3o demorou mais que o esperado");
  const audioUrl = new URL(audioPath, `${api}/`).toString();
  const audioResponse = await fetch(audioUrl, { headers: { authorization: `Bearer ${ENV.forgeApiKey}` } });
  if (!audioResponse.ok) throw new Error("N\xE3o foi poss\xEDvel baixar a narra\xE7\xE3o gerada");
  const wav = Buffer.from(await audioResponse.arrayBuffer());
  return { wav, texto: corpo.text };
}
async function concatenarWavsParaMp3(wavs) {
  if (wavs.length === 1) return converterWavParaMp3(wavs[0]);
  const pasta = await fs3.mkdtemp(path3.join(os.tmpdir(), "mago-speech-"));
  const arquivos = [];
  try {
    for (let i = 0; i < wavs.length; i += 1) {
      const arquivo = path3.join(pasta, `trecho-${i}.wav`);
      await fs3.writeFile(arquivo, wavs[i]);
      arquivos.push(arquivo);
    }
    return await new Promise((resolve, reject) => {
      const entradas = arquivos.flatMap((arquivo) => ["-i", arquivo]);
      const referencias = arquivos.map((_, i) => `[${i}:a]`).join("");
      const processo = spawn("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        ...entradas,
        "-filter_complex",
        `${referencias}concat=n=${arquivos.length}:v=0:a=1[out]`,
        "-map",
        "[out]",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "128k",
        "-f",
        "mp3",
        "pipe:1"
      ]);
      const partes = [];
      let erro = "";
      processo.stdout.on("data", (parte) => partes.push(Buffer.from(parte)));
      processo.stderr.on("data", (parte) => {
        erro += String(parte);
      });
      processo.on("error", reject);
      processo.on("close", (codigo) => codigo === 0 ? resolve(Buffer.concat(partes)) : reject(new Error(erro || "Falha ao unir os trechos da narra\xE7\xE3o")));
    });
  } finally {
    await fs3.rm(pasta, { recursive: true, force: true }).catch(() => void 0);
  }
}
async function gerarNarracao(texto) {
  const textoCompleto = texto.trim().slice(0, 5e3);
  const trechos = dividirTexto(textoCompleto);
  if (!trechos.length) throw new Error("Texto de narra\xE7\xE3o vazio");
  const resultados = [];
  for (const trecho of trechos) resultados.push(await gerarTrechoWav(trecho));
  const mp3 = await concatenarWavsParaMp3(resultados.map((item) => item.wav));
  return {
    mime: "audio/mpeg",
    audioDataUrl: `data:audio/mpeg;base64,${mp3.toString("base64")}`,
    texto: resultados.map((item) => item.texto).join(" ")
  };
}

// server/video.ts
import { promises as fs4 } from "node:fs";
import { spawn as spawn2 } from "node:child_process";
import path4 from "node:path";
import os2 from "node:os";
var MAX_VIDEO_BYTES = 60 * 1024 * 1024;
function executarFfmpeg(args, cwd) {
  return new Promise((resolve, reject) => {
    const processo = spawn2("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { cwd });
    let erro = "";
    processo.stderr.on("data", (parte) => {
      erro += String(parte);
    });
    processo.on("error", reject);
    processo.on("close", (codigo) => {
      if (codigo === 0) resolve();
      else reject(new Error(erro || "Falha ao converter o v\xEDdeo para MP4"));
    });
  });
}
async function converterWebmParaMp4Buffer(videoBase64) {
  const base64 = videoBase64.replace(/^data:[^,]+,/, "").replace(/[\r\n\s]/g, "");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64)) throw new Error("Dados do v\xEDdeo inv\xE1lidos");
  const webm = Buffer.from(base64, "base64");
  if (!webm.length || webm.length > MAX_VIDEO_BYTES) {
    throw new Error("O v\xEDdeo excede o limite de 60 MB para convers\xE3o em MP4");
  }
  const pasta = await fs4.mkdtemp(path4.join(os2.tmpdir(), "mago-mp4-"));
  const entrada = path4.join(pasta, "trailer.webm");
  const saida = path4.join(pasta, "trailer.mp4");
  try {
    await fs4.writeFile(entrada, webm);
    await executarFfmpeg([
      "-y",
      "-i",
      entrada,
      "-map",
      "0:v:0",
      "-map",
      "0:a:0?",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-threads",
      "2",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
      saida
    ], pasta);
    const mp4 = await fs4.readFile(saida);
    if (!mp4.length) throw new Error("O FFmpeg n\xE3o produziu um arquivo MP4 v\xE1lido");
    return mp4;
  } finally {
    await fs4.rm(pasta, { recursive: true, force: true }).catch(() => void 0);
  }
}
async function converterWebmParaMp4(videoBase64) {
  const mp4 = await converterWebmParaMp4Buffer(videoBase64);
  return `data:video/mp4;base64,${mp4.toString("base64")}`;
}

// server/routers.ts
var estiloPlaca = {
  texto: z2.string().trim().min(1, "Digite o texto da placa").max(300),
  fonte: z2.string().max(40),
  cor: z2.string().max(20),
  tamanho: z2.string().max(20),
  fundo: z2.string().max(20),
  filme: z2.string().max(200).nullish(),
  sinopse: z2.string().max(4e3).nullish(),
  poster: z2.string().max(800).nullish()
};
var appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    /**
     * Test helper for the login screen: shows which accounts exist in the
     * database (never passwords or hashes). Remove when testing is done.
     */
    usuariosCadastrados: publicProcedure.query(async () => {
      const lista = await listarUsuarios();
      return lista.slice(0, 100).map((u) => ({
        usuario: u.usuario,
        tipo: u.tipo,
        bloqueado: u.bloqueado,
        criado: u.criado
      }));
    }),
    login: publicProcedure.input(
      z2.object({
        usuario: z2.string().trim().min(1, "Informe o usu\xE1rio").max(64),
        senha: z2.string().min(1, "Informe a senha").max(200)
      })
    ).mutation(async ({ ctx, input }) => {
      const { erro, conta } = await autenticar(input.usuario, input.senha);
      if (erro || !conta) {
        throw new TRPCError3({ code: "UNAUTHORIZED", message: erro ?? "Usu\xE1rio ou senha incorretos" });
      }
      const token = await criarSessaoParaUsuario(ctx.req, ctx.res, conta.id);
      return {
        id: conta.id,
        usuario: conta.usuario,
        nome: conta.nome,
        tipo: conta.tipo,
        bloqueado: conta.bloqueado,
        criado: conta.criado,
        token
      };
    }),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      await sairDaSessao(ctx.req).catch(() => void 0);
      encerrarSessaoCookie(ctx.req, ctx.res);
      return { success: true };
    }),
    alterarMinhaSenha: protectedProcedure.input(z2.object({ atual: z2.string().min(1), nova: z2.string().min(4, "Use ao menos 4 caracteres").max(200) })).mutation(async ({ ctx, input }) => {
      const { conta } = await autenticar(ctx.user.usuario, input.atual);
      if (!conta) throw new TRPCError3({ code: "BAD_REQUEST", message: "Senha atual incorreta" });
      await atualizarSenhaUsuario(ctx.user.id, await hashSenha(input.nova));
      return { success: true };
    }),
    minhaMarca: protectedProcedure.query(({ ctx }) => getMarcaUsuario(ctx.user.id)),
    salvarMarca: protectedProcedure.input(z2.object({
      logoData: z2.string().max(4e6).nullable(),
      logoAtiva: z2.boolean(),
      logoPosicao: z2.enum(["superior-esquerda", "superior-direita", "inferior-esquerda", "inferior-direita", "centro"]),
      logoTamanho: z2.number().int().min(8).max(36),
      whatsapp: z2.string().max(32).nullable().optional()
    })).mutation(async ({ ctx, input }) => {
      await atualizarMarcaUsuario(ctx.user.id, input);
      return input;
    })
  }),
  placas: router({
    listar: protectedProcedure.query(({ ctx }) => listarPlacasDoUsuario(ctx.user.id)),
    salvar: protectedProcedure.input(z2.object(estiloPlaca)).mutation(async ({ ctx, input }) => {
      const id = await criarPlaca(ctx.user.id, input);
      return { id };
    }),
    excluir: protectedProcedure.input(z2.object({ id: z2.number().int().positive() })).mutation(async ({ ctx, input }) => {
      const placa = await getPlaca(input.id);
      if (!placa) throw new TRPCError3({ code: "NOT_FOUND", message: "Placa n\xE3o encontrada" });
      if (placa.usuarioId !== ctx.user.id && ctx.user.tipo !== "admin") {
        throw new TRPCError3({ code: "FORBIDDEN", message: "Sem permiss\xE3o para excluir esta placa" });
      }
      await excluirPlaca(input.id);
      return { success: true };
    })
  }),
  filmes: router({
    buscar: protectedProcedure.input(z2.object({ query: z2.string().trim().min(1).max(120) })).mutation(async ({ input }) => buscarFilme(input.query)),
    porPagina: protectedProcedure.input(z2.object({ pagina: z2.string().trim().min(1).max(200) })).query(async ({ input }) => filmePorPagina(input.pagina)),
    gerarTrailerNarrado: protectedProcedure.input(z2.object({ texto: z2.string().trim().min(10).max(5e3) })).mutation(async ({ input }) => gerarNarracao(input.texto)),
    converterVideoMp4: protectedProcedure.input(z2.object({ videoBase64: z2.string().min(1).max(85e6) })).mutation(async ({ input }) => ({ videoDataUrl: await converterWebmParaMp4(input.videoBase64) }))
  }),
  series: router({
    buscar: protectedProcedure.input(z2.object({ query: z2.string().trim().min(1).max(120) })).mutation(async ({ input }) => buscarSerie(input.query)),
    porPagina: protectedProcedure.input(z2.object({ pagina: z2.string().trim().min(1).max(200) })).query(async ({ input }) => seriePorPagina(input.pagina))
  }),
  jogos: router({
    hoje: protectedProcedure.query(() => buscarJogosDoDia())
  }),
  streamings: router({
    artes: protectedProcedure.query(() => listarArtesStreaming())
  }),
  revendas: router({
    criar: resellerProcedure.input(
      z2.object({
        usuario: z2.string().trim().min(3, "Use ao menos 3 caracteres").max(32, "M\xE1ximo de 32 caracteres").regex(/^[A-Za-z0-9._-]+$/, "Use apenas letras, n\xFAmeros, ponto, h\xEDfen ou _"),
        nome: z2.string().trim().max(120).optional(),
        senha: z2.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200),
        whatsapp: z2.string().max(32).nullable().optional()
      })
    ).mutation(async ({ input }) => {
      const existentes = await listarUsuarios(input.usuario);
      if (existentes.some((usuario) => usuario.usuario.toLowerCase() === input.usuario.toLowerCase())) {
        throw new TRPCError3({ code: "CONFLICT", message: "Este usu\xE1rio j\xE1 existe" });
      }
      const id = await criarUsuario({
        usuario: input.usuario,
        nome: input.nome || null,
        senhaHash: await hashSenha(input.senha),
        tipo: "revendedor",
        whatsapp: input.whatsapp ?? null
      });
      return { id, usuario: input.usuario };
    })
  }),
  admin: router({
    estatisticas: adminProcedure.query(async () => {
      const [usuarios2, placas2, revendedores, artes] = await Promise.all([contarUsuarios(), contarPlacas(), contarRevendedores(), contarArtesStreaming()]);
      return { usuarios: usuarios2, placas: placas2, revendedores, artes };
    }),
    usuarios: adminProcedure.input(z2.object({ busca: z2.string().max(80).optional() })).query(async ({ input }) => listarUsuarios(input.busca)),
    criarUsuario: adminProcedure.input(
      z2.object({
        usuario: z2.string().trim().min(3, "Use ao menos 3 caracteres").max(32, "M\xE1ximo de 32 caracteres").regex(/^[A-Za-z0-9._-]+$/, "Use apenas letras, n\xFAmeros, ponto, h\xEDfen ou _"),
        nome: z2.string().trim().max(120).optional(),
        senha: z2.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200),
        tipo: z2.enum(["admin", "cliente", "revendedor"]),
        whatsapp: z2.string().max(32).nullable().optional()
      })
    ).mutation(async ({ input }) => {
      await garantirAdminInicial();
      const existentes = await listarUsuarios(input.usuario);
      if (existentes.some((u) => u.usuario.toLowerCase() === input.usuario.toLowerCase())) {
        throw new TRPCError3({ code: "CONFLICT", message: "Este usu\xE1rio j\xE1 existe" });
      }
      const id = await criarUsuario({
        usuario: input.usuario,
        nome: input.nome || null,
        senhaHash: await hashSenha(input.senha),
        tipo: input.tipo,
        whatsapp: input.whatsapp ?? null
      });
      return { id };
    }),
    bloquear: adminProcedure.input(z2.object({ id: z2.number().int().positive(), bloqueado: z2.boolean() })).mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) {
        throw new TRPCError3({ code: "BAD_REQUEST", message: "Voc\xEA n\xE3o pode bloquear a pr\xF3pria conta" });
      }
      const alvo = await getUsuarioPorId(input.id);
      if (!alvo) throw new TRPCError3({ code: "NOT_FOUND", message: "Usu\xE1rio n\xE3o encontrado" });
      await definirBloqueioUsuario(input.id, input.bloqueado);
      return { success: true };
    }),
    editarSenha: adminProcedure.input(z2.object({ id: z2.number().int().positive(), senha: z2.string().min(4, "A senha precisa de ao menos 4 caracteres").max(200) })).mutation(async ({ input }) => {
      const alvo = await getUsuarioPorId(input.id);
      if (!alvo) throw new TRPCError3({ code: "NOT_FOUND", message: "Usu\xE1rio n\xE3o encontrado" });
      await atualizarSenhaUsuario(input.id, await hashSenha(input.senha));
      return { success: true };
    }),
    excluirUsuario: adminProcedure.input(z2.object({ id: z2.number().int().positive() })).mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) {
        throw new TRPCError3({ code: "BAD_REQUEST", message: "Voc\xEA n\xE3o pode excluir a pr\xF3pria conta" });
      }
      const alvo = await getUsuarioPorId(input.id);
      if (!alvo) throw new TRPCError3({ code: "NOT_FOUND", message: "Usu\xE1rio n\xE3o encontrado" });
      await excluirUsuario(input.id);
      return { success: true };
    }),
    placas: adminProcedure.input(z2.object({ busca: z2.string().max(80).optional() })).query(async ({ input }) => listarTodasPlacas(input.busca))
  })
});

// server/_core/context.ts
async function createContext(opts) {
  let user = null;
  try {
    user = await obterUsuarioDaRequisicao(opts.req);
  } catch (error) {
    user = null;
  }
  return {
    req: opts.req,
    res: opts.res,
    user
  };
}

// server/_core/apiApp.ts
function createApiApp() {
  const app = express2();
  app.use(express2.json({ limit: "85mb" }));
  app.use(express2.urlencoded({ limit: "85mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.post("/api/video/mp4", express2.raw({ type: ["application/octet-stream", "video/webm"], limit: "60mb" }), async (req, res) => {
    const usuario = await obterUsuarioDaRequisicao(req).catch(() => null);
    if (!usuario) {
      res.status(401).json({ error: "Fa\xE7a login para continuar" });
      return;
    }
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      res.status(400).json({ error: "V\xEDdeo WebM vazio ou inv\xE1lido" });
      return;
    }
    try {
      const mp4 = await converterWebmParaMp4Buffer(req.body.toString("base64"));
      res.status(200).set({ "Content-Type": "video/mp4", "Content-Length": String(mp4.length), "Content-Disposition": "attachment; filename=trailer-mago.mp4", "Cache-Control": "no-store" }).send(mp4);
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : "N\xE3o foi poss\xEDvel converter o v\xEDdeo para MP4";
      res.status(400).json({ error: mensagem });
    }
  });
  app.get("/api/poster", async (req, res) => {
    const raw = String(req.query.u ?? "");
    let url;
    try {
      url = new URL(raw);
    } catch {
      res.status(400).json({ error: "invalid url" });
      return;
    }
    if (url.protocol !== "https:" || !POSTER_HOSTS.has(url.hostname)) {
      res.status(400).json({ error: "host not allowed" });
      return;
    }
    try {
      const upstream = await fetch(url, { headers: { "User-Agent": "MagoSupremo/1.0", Accept: "image/*" }, redirect: "follow" });
      const tipo = upstream.headers.get("content-type") ?? "image/jpeg";
      if (!upstream.ok || !tipo.startsWith("image/")) {
        res.status(502).end();
        return;
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.set("Content-Type", tipo);
      res.set("Cache-Control", "public, max-age=86400");
      res.set("Access-Control-Allow-Origin", "*");
      res.send(buffer);
    } catch {
      res.status(502).end();
    }
  });
  registerOAuthRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  return app;
}

// server/_core/index.ts
async function startServer() {
  const app = createApiApp();
  const server = createServer(app);
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }
  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", (error) => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => {
    console.log(`Server listening on port ${port}`);
    void garantirAdminInicial();
  });
}
startServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
