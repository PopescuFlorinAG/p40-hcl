import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { signSessionToken, verifySessionToken } from "../src/auth/session";
import { runMigrations } from "../src/db/migrate";
import { createPool } from "../src/db/pool";
import { seedUsers } from "../src/db/seed";

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/hcl_test";
const sessionSecret =
  process.env.SESSION_SECRET || "test-session-secret-at-least-32-chars-long";

describe("Authentication & Role Authorization", () => {
  const pool = createPool(databaseUrl);
  const app = createApp({ pool, sessionSecret, isProduction: false });

  beforeAll(async () => {
    await runMigrations(pool);
    await seedUsers(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("GET /api/me returns 401 without session cookie", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(401);
  });

  it("GET /api/admin/overview returns 401 without session cookie", async () => {
    const res = await request(app).get("/api/admin/overview");
    expect(res.status).toBe(401);
  });

  it("POST /api/auth/login rejects wrong password with 401", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@hcl.local", password: "WrongPassword!" });
    expect(res.status).toBe(401);
  });

  it("abonat can login and access /api/me, but gets 403 on /api/admin/overview", async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post("/api/auth/login")
      .send({ email: "abonat@hcl.local", password: "AbonatPass123!" });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe("abonat");
    expect(loginRes.headers["set-cookie"]?.[0]).toContain("HttpOnly");

    const meRes = await agent.get("/api/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("abonat@hcl.local");

    const adminRes = await agent.get("/api/admin/overview");
    expect(adminRes.status).toBe(403);
  });

  it("admin can login and access /api/admin/overview", async () => {
    const agent = request.agent(app);
    const loginRes = await agent
      .post("/api/auth/login")
      .send({ email: "admin@hcl.local", password: "AdminPass123!" });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe("admin");

    const adminRes = await agent.get("/api/admin/overview");
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.usersCount).toBeGreaterThanOrEqual(3);

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get("/api/me");
    expect(afterLogout.status).toBe(401);
  });

  it("verifySessionToken rejects tampered or expired tokens", () => {
    const valid = signSessionToken(
      {
        sub: 1,
        email: "admin@hcl.local",
        role: "admin",
        fullName: "Admin",
      },
      sessionSecret,
      60
    );
    expect(verifySessionToken(valid, sessionSecret)?.email).toBe("admin@hcl.local");
    expect(verifySessionToken(`${valid}tamper`, sessionSecret)).toBeNull();

    const expired = signSessionToken(
      {
        sub: 1,
        email: "admin@hcl.local",
        role: "admin",
        fullName: "Admin",
      },
      sessionSecret,
      -10
    );
    expect(verifySessionToken(expired, sessionSecret)).toBeNull();
  });
});
