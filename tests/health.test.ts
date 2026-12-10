import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { loadEnv } from "../src/config/env";
import { runMigrations } from "../src/db/migrate";
import { createPool } from "../src/db/pool";

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/hcl_test";
const sessionSecret =
  process.env.SESSION_SECRET || "test-session-secret-at-least-32-chars-long";

describe("Health, pages & env validation", () => {
  const pool = createPool(databaseUrl);
  const app = createApp({ pool, sessionSecret, isProduction: false });

  beforeAll(async () => {
    await runMigrations(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("GET /health returns 200 and connected db status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.db).toBe("connected");
  });

  it("GET / returns 200 HTML", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.text).toContain("P40");
  });

  it("GET /login returns 200 HTML with email and password inputs", async () => {
    const res = await request(app).get("/login");
    expect(res.status).toBe(200);
    expect(res.text).toContain('name="email"');
    expect(res.text).toContain('name="password"');
  });

  it("loadEnv throws when SESSION_SECRET is missing", () => {
    expect(() =>
      loadEnv({
        NODE_ENV: "production",
        DATABASE_URL: databaseUrl,
      })
    ).toThrow(/SESSION_SECRET/);
  });
});
