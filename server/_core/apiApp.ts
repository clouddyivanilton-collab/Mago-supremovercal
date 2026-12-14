import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import {
  autenticar,
  criarSessaoParaUsuario,
  encerrarSessaoCookie,
  obterUsuarioDaRequisicao,
  sairDaSessao,
} from "../auth";
import { POSTER_HOSTS } from "../filmes";
import { converterWebmParaMp4Buffer } from "../video";

/**
 * Express API compartilhada pelo servidor tradicional e pelo handler da Vercel.
 * A função não chama listen(): cada ambiente decide como servir o app.
 */
export function createApiApp() {
  const app = express();

  app.use(express.json({ limit: "85mb" }));
  app.use(express.urlencoded({ limit: "85mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.post("/api/login", async (req, res, next) => {
    try {
      const usuario = String(req.body?.usuario ?? req.body?.username ?? "").trim();
      const senha = String(req.body?.senha ?? req.body?.password ?? "");
      if (!usuario || !senha) {
        res.status(400).json({ error: "Informe o usuário e a senha" });
        return;
      }
      const { erro, conta } = await autenticar(usuario, senha);
      if (erro || !conta) {
        res.status(401).json({ error: erro ?? "Usuário ou senha incorretos" });
        return;
      }
      const token = await criarSessaoParaUsuario(req, res, conta.id);
      res.status(200).json({
        id: conta.id,
        usuario: conta.usuario,
        nome: conta.nome,
        tipo: conta.tipo,
        bloqueado: conta.bloqueado,
        criado: conta.criado,
        token,
      });
    } catch (error) {
      next(error);
    }
  });
  app.get("/api/me", async (req, res) => {
    const usuario = await obterUsuarioDaRequisicao(req).catch(() => null);
    if (!usuario) {
      res.status(401).json({ error: "Não autenticado" });
      return;
    }
    res.json(usuario);
  });
  app.post("/api/logout", async (req, res) => {
    await sairDaSessao(req).catch(() => undefined);
    encerrarSessaoCookie(req, res);
    res.json({ success: true });
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  // Em Vercel, o limite de payload da plataforma pode ser menor que este limite.
  // Para trailers grandes, use o deploy Docker atual ou um serviço de mídia externo.
  app.post("/api/video/mp4", express.raw({ type: ["application/octet-stream", "video/webm"], limit: "60mb" }), async (req, res) => {
    const usuario = await obterUsuarioDaRequisicao(req).catch(() => null);
    if (!usuario) { res.status(401).json({ error: "Faça login para continuar" }); return; }
    if (!Buffer.isBuffer(req.body) || !req.body.length) { res.status(400).json({ error: "Vídeo WebM vazio ou inválido" }); return; }
    try {
      const mp4 = await converterWebmParaMp4Buffer(req.body.toString("base64"));
      res.status(200).set({ "Content-Type": "video/mp4", "Content-Length": String(mp4.length), "Content-Disposition": "attachment; filename=trailer-mago.mp4", "Cache-Control": "no-store" }).send(mp4);
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : "Não foi possível converter o vídeo para MP4";
      res.status(400).json({ error: mensagem });
    }
  });

  app.get("/api/poster", async (req, res) => {
    const raw = String(req.query.u ?? "");
    let url: URL;
    try { url = new URL(raw); } catch { res.status(400).json({ error: "invalid url" }); return; }
    if (url.protocol !== "https:" || !POSTER_HOSTS.has(url.hostname)) { res.status(400).json({ error: "host not allowed" }); return; }
    try {
      const upstream = await fetch(url, { headers: { "User-Agent": "MagoSupremo/1.0", Accept: "image/*" }, redirect: "follow" });
      const tipo = upstream.headers.get("content-type") ?? "image/jpeg";
      if (!upstream.ok || !tipo.startsWith("image/")) { res.status(502).end(); return; }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.set("Content-Type", tipo);
      res.set("Cache-Control", "public, max-age=86400");
      res.set("Access-Control-Allow-Origin", "*");
      res.send(buffer);
    } catch { res.status(502).end(); }
  });

  registerOAuthRoutes(app);
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));

  // Nunca devolver o HTML padrão do Express para uma chamada da API.
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Rota de API não encontrada" });
  });
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const mensagem = error instanceof Error ? error.message : "Erro interno da API";
    if (res.headersSent) return;
    res.status(500).json({ error: mensagem });
  });
  return app;
}
