import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { runMigrations } from "../src/db/migrate";
import { createPool } from "../src/db/pool";
import { seedUsers } from "../src/db/seed";

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/hcl_test";
const sessionSecret =
  process.env.SESSION_SECRET || "test-session-secret-at-least-32-chars-long";

describe("Resolutions search, lifecycle at date, and curator uncertainties API", () => {
  const pool = createPool(databaseUrl);
  const app = createApp({ pool, sessionSecret, isProduction: false });
  let baseId = 0;
  let ambiguousLinkId = 0;

  beforeAll(async () => {
    await runMigrations(pool);
    await seedUsers(pool);

    await pool.query("DELETE FROM resolution_links");
    await pool.query("DELETE FROM resolutions");

    const r1 = await pool.query<{ id: number }>(
      `INSERT INTO resolutions (number, year, adopted_at, title, raw_text)
       VALUES (45, 2022, '2022-05-10', 'Aprobare regulament parcări Sibiu', 'Art. 1. Regulament parcări.')
       RETURNING id`
    );
    baseId = r1.rows[0].id;

    const r2 = await pool.query<{ id: number }>(
      `INSERT INTO resolutions (number, year, adopted_at, title, raw_text)
       VALUES (10, 2024, '2024-02-01', 'Modificare regulament parcări', 'Se modifică HCL nr. 45/2022.')
       RETURNING id`
    );

    await pool.query(
      `INSERT INTO resolution_links
         (source_resolution_id, target_resolution_id, raw_reference, target_number, target_year, relation_type, resolution_status, confidence)
       VALUES ($1, $2, 'HCL nr. 45/2022', 45, 2022, 'modifies', 'auto_resolved', 0.95)`,
      [r2.rows[0].id, baseId]
    );

    const linkRes = await pool.query<{ id: number }>(
      `INSERT INTO resolution_links
         (source_resolution_id, target_resolution_id, raw_reference, target_number, target_year, relation_type, resolution_status, confidence, uncertainty_reason)
       VALUES ($1, NULL, 'HCL nr. 45', 45, NULL, 'repeals', 'ambiguous', 0.4, 'An lipsă cu candidați multipli')
       RETURNING id`,
      [r2.rows[0].id]
    );
    ambiguousLinkId = linkRes.rows[0].id;
  });

  afterAll(async () => {
    await pool.end();
  });

  it("GET /api/resolutions searches with Romanian tsvector (with and without diacritics)", async () => {
    const withoutDiacritics = await request(app).get("/api/resolutions?q=parcari");
    expect(withoutDiacritics.status).toBe(200);
    expect(withoutDiacritics.body.items).toHaveLength(2);
    expect(
      withoutDiacritics.body.items.map((i: { number: number }) => i.number)
    ).toContain(45);

    const withDiacritics = await request(app).get(
      `/api/resolutions?q=${encodeURIComponent("parcări")}`
    );
    expect(withDiacritics.status).toBe(200);
    expect(withDiacritics.body.items.length).toBeGreaterThanOrEqual(1);
  });

  it("GET /api/resolutions/:id?at=2023-01-01 vs 2024-03-15 computes state at date", async () => {
    const beforeMod = await request(app).get(`/api/resolutions/${baseId}?at=2023-01-01`);
    expect(beforeMod.status).toBe(200);
    expect(beforeMod.body.lifecycle.status).toBe("in_vigoare");

    const afterMod = await request(app).get(`/api/resolutions/${baseId}?at=2024-03-15`);
    expect(afterMod.status).toBe(200);
    expect(afterMod.body.lifecycle.status).toBe("modificata_partial");
  });

  it("curator uncertainties route enforces 401/403 and allows curator to resolve", async () => {
    const unauth = await request(app).get("/api/curator/uncertainties");
    expect(unauth.status).toBe(401);

    const abonat = request.agent(app);
    await abonat
      .post("/api/auth/login")
      .send({ email: "abonat@hcl.local", password: "AbonatPass123!" });
    const forbidden = await abonat.get("/api/curator/uncertainties");
    expect(forbidden.status).toBe(403);

    const curator = request.agent(app);
    await curator
      .post("/api/auth/login")
      .send({ email: "curator@hcl.local", password: "CuratorPass123!" });

    const listRes = await curator.get("/api/curator/uncertainties");
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.some((i: { id: number }) => i.id === ambiguousLinkId)).toBe(true);

    const resolveRes = await curator
      .post(`/api/curator/uncertainties/${ambiguousLinkId}/resolve`)
      .send({ action: "confirm", targetResolutionId: baseId });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.link.resolution_status).toBe("confirmed");
  });
});
