import type { NextFunction, Request, Response } from "express";
import {
  SESSION_COOKIE_NAME,
  type SessionPayload,
  type UserRole,
  verifySessionToken,
} from "../auth/session";

declare global {
  namespace Express {
    interface Request {
      user?: SessionPayload;
    }
  }
}

export function attachUser(sessionSecret: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (typeof token === "string" && token.length > 0) {
      const payload = verifySessionToken(token, sessionSecret);
      if (payload) {
        req.user = payload;
      }
    }
    next();
  };
}

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ error: "Autentificare necesară" });
    return;
  }
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: "Autentificare necesară" });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: "Acces interzis pentru acest rol" });
      return;
    }
    next();
  };
}
