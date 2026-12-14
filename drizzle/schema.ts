import { boolean, int, mediumtext, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow (Manus OAuth template). Unused by the
 * MAGO SUPREMO login, kept so the starter migration stays valid.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Application accounts: username + password, created by the admin.
 */
export const usuarios = mysqlTable("usuarios", {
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
  atualizado: timestamp("atualizado").defaultNow().onUpdateNow().notNull(),
});

export type Usuario = typeof usuarios.$inferSelect;

/** Artes prontas para revendedores, persistidas no banco gerenciado. */
export const artesStreaming = mysqlTable("artesStreaming", {
  id: int("id").autoincrement().primaryKey(),
  titulo: varchar("titulo", { length: 160 }).notNull(),
  subtitulo: varchar("subtitulo", { length: 240 }).notNull(),
  tema: varchar("tema", { length: 32 }).notNull().default("roxo"),
  ativo: boolean("ativo").default(true).notNull(),
  criado: timestamp("criado").defaultNow().notNull(),
});

export type ArteStreaming = typeof artesStreaming.$inferSelect;

/**
 * Saved neon plaques. `texto` is the plaque text, the rest describe the style.
 */
export const placas = mysqlTable("placas", {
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
  criado: timestamp("criado").defaultNow().notNull(),
});

export type Placa = typeof placas.$inferSelect;

/**
 * Server-side sessions for the custom login (hashed random tokens).
 */
export const sessoes = mysqlTable("sessoes", {
  id: int("id").autoincrement().primaryKey(),
  tokenHash: varchar("tokenHash", { length: 128 }).notNull().unique(),
  usuarioId: int("usuarioId").notNull(),
  expiraEm: timestamp("expiraEm").notNull(),
  criado: timestamp("criado").defaultNow().notNull(),
});

export type Sessao = typeof sessoes.$inferSelect;
