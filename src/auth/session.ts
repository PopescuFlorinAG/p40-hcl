import crypto from "node:crypto";

export type UserRole = "abonat" | "curator" | "admin";

export interface SessionPayload {
  sub: number;
  email: string;
  role: UserRole;
  fullName: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = "hcl_session";
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLength), "base64").toString("utf-8");
}

export function signSessionToken(
  user: Omit<SessionPayload, "exp">,
  secret: string,
  ttlSeconds = DEFAULT_TTL_SECONDS
): string {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signature = base64UrlEncode(
    crypto.createHmac("sha256", secret).update(encodedPayload).digest()
  );
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(
  token: string,
  secret: string
): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return null;
  }

  const expectedSig = base64UrlEncode(
    crypto.createHmac("sha256", secret).update(encodedPayload).digest()
  );

  const providedBuf = Buffer.from(providedSig, "utf-8");
  const expectedBuf = Buffer.from(expectedSig, "utf-8");
  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (
      typeof parsed.sub !== "number" ||
      typeof parsed.email !== "string" ||
      typeof parsed.role !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
