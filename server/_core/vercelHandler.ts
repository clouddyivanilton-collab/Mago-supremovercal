import type { Request, Response } from "express";
import { createApiApp } from "./apiApp";

const app = createApiApp();

export function vercelHandler(req: Request, res: Response) {
  return app(req, res);
}
