import bcrypt from "bcryptjs";
import { Router, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import type { Pool } from "pg";
import { z } from "zod";
import {
  SESSION_COOKIE_NAME,
  type UserRole,
  signSessionToken,
} from "../auth/session";
import { requireAuth, requireRole } from "../middleware/auth";

const loginSchema = z.object({
  email: z.string().email("Email invalid"),
  password: z.string().min(1, "Parola este obligatorie"),
});

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  role: UserRole;
  full_name: string;
}

export function createAuthRouter(
  pool: Pool,
  sessionSecret: string,
  isProduction: boolean
): Router {
  const router = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Prea multe încercări de autentificare. Încercați mai târziu." },
  });

  router.post(
    "/api/auth/login",
    loginLimiter,
    async (req: Request, res: Response) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: "Date de autentificare invalide" });
        return;
      }

      const { email, password } = parsed.data;
      const result = await pool.query<UserRow>(
        "SELECT id, email, password_hash, role, full_name FROM users WHERE email = $1",
        [email.toLowerCase().trim()]
      );

      const user = result.rows[0];
      if (!user) {
        res.status(401).json({ error: "Email sau parolă incorectă" });
        return;
      }

      const validPassword = await bcrypt.compare(password, user.password_hash);
      if (!validPassword) {
        res.status(401).json({ error: "Email sau parolă incorectă" });
        return;
      }

      const token = signSessionToken(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          fullName: user.full_name,
        },
        sessionSecret
      );

      res.cookie(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: isProduction,
        maxAge: 1000 * 60 * 60 * 24 * 7,
        path: "/",
      });

      const acceptsHtml = req.headers.accept?.includes("text/html");
      if (
        acceptsHtml &&
        req.headers["content-type"]?.includes("application/x-www-form-urlencoded")
      ) {
        res.redirect("/");
        return;
      }

      res.status(200).json({
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          fullName: user.full_name,
        },
      });
    }
  );

  router.post("/api/auth/logout", (_req: Request, res: Response) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      path: "/",
    });
    res.status(200).json({ ok: true });
  });

  router.get("/api/me", requireAuth, (req: Request, res: Response) => {
    res.status(200).json({
      user: {
        id: req.user!.sub,
        email: req.user!.email,
        role: req.user!.role,
        fullName: req.user!.fullName,
      },
    });
  });

  router.get(
    "/api/admin/overview",
    requireRole("admin"),
    async (_req: Request, res: Response) => {
      const countRes = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM users"
      );
      res.status(200).json({
        usersCount: Number(countRes.rows[0]?.count ?? 0),
      });
    }
  );

  return router;
}
