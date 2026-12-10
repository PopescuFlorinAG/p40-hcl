import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runMigrations } from "../src/db/migrate";
import { createPool } from "../src/db/pool";
import { parseRobotsTxt, createPoliteFetcher } from "../src/crawler/robots";
import {
  buildSibiuSearchUrl,
  parseSibiuDetailPage,
  parseSibiuSearchResults,
} from "../src/crawler/sibiuParser";
import { crawlSibiuResolutions } from "../src/crawler/sibiuCrawler";

const FIXTURES_DIR = path.join(__dirname, "fixtures", "sibiu");
const resultsFixture = fs.readFileSync(
  path.join(FIXTURES_DIR, "results_2025_p1.html"),
  "utf8"
);
const detailFixture = fs.readFileSync(
  path.join(FIXTURES_DIR, "detaliu_1_2025.html"),
  "utf8"
);

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/hcl_test";

describe("robots.txt policy & polite fetcher", () => {
  it("blocks disallowed paths for User-agent: * (e.g. www.sibiu.ro)", () => {
    const robots = [
      "User-agent: Googlebot",
      "Allow: /",
      "",
      "User-agent: *",
      "Disallow: /",
    ].join("\n");

    const policy = parseRobotsTxt(robots, "P40-HCL-Crawler/1.0");
    expect(policy.isAllowed("/consiliu/procese")).toBe(false);
    expect(policy.isAllowed("/ro2/pdf2025/HCL_1_2025.pdf")).toBe(false);
  });

  it("allows paths when robots.txt has no matching Disallow or returns 404", async () => {
    const calls: Array<{ url: string; userAgent: string | undefined }> = [];
    const sleeps: number[] = [];

    const mockFetch = async (
      url: string,
      init?: RequestInit
    ): Promise<Response> => {
      const headers = new Headers(init?.headers);
      calls.push({ url, userAgent: headers.get("user-agent") ?? undefined });

      if (url.endsWith("/robots.txt")) {
        return new Response("Not Found", { status: 404 });
      }
      return new Response("<html>ok</html>", { status: 200 });
    };

    const fetcher = createPoliteFetcher({
      userAgent: "P40-HCL-Test/1.0",
      minDelayMs: 250,
      fetchImpl: mockFetch,
      sleepImpl: async (ms) => {
        sleeps.push(ms);
      },
    });

    const r1 = await fetcher("https://e-serviciielectronice.sibiu.ro/page1");
    const r2 = await fetcher("https://e-serviciielectronice.sibiu.ro/page2");

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(calls[0].userAgent).toBe("P40-HCL-Test/1.0");
    expect(sleeps.length).toBeGreaterThanOrEqual(1);
    expect(sleeps[0]).toBeGreaterThan(0);
  });

  it("throws when fetching a URL disallowed by robots.txt", async () => {
    const mockFetch = async (url: string): Promise<Response> => {
      if (url.endsWith("/robots.txt")) {
        return new Response("User-agent: *\nDisallow: /\n", { status: 200 });
      }
      return new Response("secret", { status: 200 });
    };

    const fetcher = createPoliteFetcher({
      userAgent: "P40-HCL-Test/1.0",
      minDelayMs: 0,
      fetchImpl: mockFetch,
      sleepImpl: async () => {},
    });

    await expect(
      fetcher("https://www.sibiu.ro/ro2/pdf2025/HCL_1_2025.pdf")
    ).rejects.toThrow(/robots\.txt/i);
  });
});

describe("Sibiu HTML parsers", () => {
  it("builds valid RegistruHCLResults URL", () => {
    const url = buildSibiuSearchUrl(2025, 2);
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(
      "https://e-serviciielectronice.sibiu.ro/Registratura/RegistruHCLResults"
    );
    expect(JSON.parse(parsed.searchParams.get("jsonQuery") || "{}")).toEqual({
      Type: "Advanced",
      selAn: "2025",
      CurrentPage: "2",
    });
  });

  it("parses search results fixture (count, pages, items)", () => {
    const page = parseSibiuSearchResults(resultsFixture);
    expect(page.totalResults).toBe(466);
    expect(page.totalPages).toBe(24);
    expect(page.items).toHaveLength(20);
    expect(page.items[0]).toEqual({
      number: 1,
      year: 2025,
      title: "HOTĂRÂREA NR. 1 privind utilizarea excedentului bugetar",
      detailUrl:
        "https://e-serviciielectronice.sibiu.ro/Registratura/DetaliuHCL?nr=1&an=2025",
    });
  });

  it("parses DetaliuHCL fixture (adoptedAt, title, initiator, clean rawText)", () => {
    const detail = parseSibiuDetailPage(detailFixture, {
      number: 1,
      year: 2025,
      sourceUrl:
        "https://e-serviciielectronice.sibiu.ro/Registratura/DetaliuHCL?nr=1&an=2025",
    });

    expect(detail.number).toBe(1);
    expect(detail.year).toBe(2025);
    expect(detail.adoptedAt).toBe("2025-01-08");
    expect(detail.title).toContain("HOTĂRÂREA NR. 1");
    expect(detail.title).toContain("excedentului bugetar");
    expect(detail.initiator).toContain("Astrid Cora Fodor");
    expect(detail.rawText).toContain("Art.1.");
    expect(detail.rawText).toContain("320.300.325,49 lei");
    expect(detail.rawText).not.toContain("<BODY");
    expect(detail.rawText).not.toContain("&nbsp;");
  });
});

describe("Sibiu crawler DB integration", () => {
  const pool = createPool(databaseUrl);

  beforeAll(async () => {
    await runMigrations(pool);
    await pool.query("DELETE FROM resolution_links");
    await pool.query("DELETE FROM resolutions");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("crawls from fixtures, upserts resolutions idempotently, and extracts links", async () => {
    const modifyingDetailHtml = detailFixture
      .replace("Hotărârea nr. 1 din 2025", "Hotărârea nr. 2 din 2025")
      .replace("HOTĂRÂREA NR. 1", "HOTĂRÂREA NR. 2")
      .replace(
        "Se aprobã acoperirea definitivã",
        "Se modifică HCL nr. 1/2025 privind excedentul bugetar."
      )
      .replace("08.01.2025", "15.01.2025");

    const mockFetcher = async (url: string): Promise<Response> => {
      if (url.includes("RegistruHCLResults")) {
        return new Response(resultsFixture, { status: 200 });
      }
      if (url.includes("nr=1&an=2025")) {
        return new Response(detailFixture, { status: 200 });
      }
      if (url.includes("nr=2&an=2025")) {
        return new Response(modifyingDetailHtml, { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    };

    const summary = await crawlSibiuResolutions({
      pool,
      fetcher: mockFetcher,
      years: [2025],
      limit: 2,
    });

    expect(summary.fetched).toBe(2);
    expect(summary.upserted).toBe(2);

    const resRows = await pool.query<{ number: number; year: number; adopted_at: string }>(
      "SELECT number, year, adopted_at::text FROM resolutions WHERE year = 2025 ORDER BY number"
    );
    expect(resRows.rows).toHaveLength(2);
    expect(resRows.rows[0].number).toBe(1);
    expect(resRows.rows[0].adopted_at).toBe("2025-01-08");

    const linkRows = await pool.query<{
      target_number: number;
      target_year: number | null;
      resolution_status: string;
    }>(
      "SELECT target_number, target_year, resolution_status FROM resolution_links"
    );
    expect(linkRows.rows.some((l) => l.target_number === 1 && l.target_year === 2025)).toBe(
      true
    );

    // Second run should be idempotent (no duplicate resolutions or duplicate links)
    const summary2 = await crawlSibiuResolutions({
      pool,
      fetcher: mockFetcher,
      years: [2025],
      limit: 2,
    });
    expect(summary2.upserted).toBe(2);
    const resCountAfter = await pool.query<{ count: string }>(
      "SELECT COUNT(*)::text AS count FROM resolutions WHERE year = 2025"
    );
    expect(Number(resCountAfter.rows[0].count)).toBe(2);
  });
});
