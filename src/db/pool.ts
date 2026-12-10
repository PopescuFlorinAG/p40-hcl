import { Pool } from "pg";

export function createPool(databaseUrl: string): Pool {
  const needsSsl =
    databaseUrl.includes("sslmode=require") ||
    databaseUrl.includes(".render.com");

  return new Pool({
    connectionString: databaseUrl,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  });
}
