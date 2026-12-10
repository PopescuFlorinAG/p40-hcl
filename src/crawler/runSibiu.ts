import { runMigrations } from "../db/migrate";
import { createPool } from "../db/pool";
import { createPoliteFetcher } from "./robots";
import { crawlSibiuResolutions } from "./sibiuCrawler";

function parseArgs(argv: string[]): {
  years: number[];
  limit: number | undefined;
  delayMs: number;
} {
  let years = [2024, 2025, 2026];
  let limit: number | undefined;
  let delayMs = 600;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--years" && argv[i + 1]) {
      years = argv[i + 1]
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isInteger(n) && n >= 1996);
      i += 1;
    } else if (arg === "--limit" && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) {
        limit = parsed;
      }
      i += 1;
    } else if (arg === "--delay" && argv[i + 1]) {
      const parsed = Number(argv[i + 1]);
      if (Number.isFinite(parsed) && parsed >= 0) {
        delayMs = parsed;
      }
      i += 1;
    }
  }

  return { years, limit, delayMs };
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  const { years, limit, delayMs } = parseArgs(process.argv.slice(2));
  const pool = createPool(databaseUrl);

  try {
    await runMigrations(pool);
    const fetcher = createPoliteFetcher({
      userAgent: "P40-HCL-Sibiu-Crawler/1.0 (+https://hcl-ke73.onrender.com)",
      minDelayMs: delayMs,
    });

    const summary = await crawlSibiuResolutions({
      pool,
      fetcher,
      years,
      limit,
      onProgress: ({ year, number }) => {
        process.stdout.write(`Ingested HCL ${number}/${year}\n`);
      },
    });

    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
