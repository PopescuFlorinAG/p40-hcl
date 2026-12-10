import cookieParser from "cookie-parser";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import type { Pool } from "pg";
import { attachUser } from "./middleware/auth";
import { createAuthRouter } from "./routes/auth";
import { createPagesRouter } from "./routes/pages";
import { createResolutionsRouter } from "./routes/resolutions";

export interface AppConfig {
  pool: Pool;
  sessionSecret: string;
  isProduction: boolean;
}

export function createApp(config: AppConfig): Express {
  const app = express();

  if (config.isProduction) {
    app.set("trust proxy", 1);
  }

  app.use(helmet());
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: false }));
  app.use(cookieParser());
  app.use(attachUser(config.sessionSecret));

  app.get("/health", async (_req: Request, res: Response) => {
    try {
      await config.pool.query("SELECT 1");
      res.status(200).json({
        status: "ok",
        db: "connected",
        timestamp: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        status: "error",
        db: "disconnected",
      });
    }
  });

  app.use(createPagesRouter());
  app.use(createAuthRouter(config.pool, config.sessionSecret, config.isProduction));
  app.use(createResolutionsRouter(config.pool));

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled error:", err.message);
    res.status(500).json({ error: "Eroare internă a serverului" });
  });

  return app;
}
