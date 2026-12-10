import bcrypt from "bcryptjs";
import type { Pool } from "pg";
import { createPool } from "./pool";

interface SeedUser {
  email: string;
  password: string;
  role: "admin" | "curator" | "abonat";
  fullName: string;
}

export async function seedUsers(pool: Pool): Promise<void> {
  const users: SeedUser[] = [
    {
      email: "admin@hcl.local",
      password: process.env.SEED_ADMIN_PASSWORD || "AdminPass123!",
      role: "admin",
      fullName: "Administrator HCL",
    },
    {
      email: "curator@hcl.local",
      password: process.env.SEED_CURATOR_PASSWORD || "CuratorPass123!",
      role: "curator",
      fullName: "Curator HCL",
    },
    {
      email: "abonat@hcl.local",
      password: process.env.SEED_ABONAT_PASSWORD || "AbonatPass123!",
      role: "abonat",
      fullName: "Abonat Demo",
    },
  ];

  for (const user of users) {
    const hash = await bcrypt.hash(user.password, 10);
    await pool.query(
      `INSERT INTO users (email, password_hash, role, full_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [user.email, hash, user.role, user.fullName]
    );
  }
}

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run seed");
  }
  const pool = createPool(databaseUrl);
  try {
    await seedUsers(pool);
    console.log("Seed completed successfully");
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
}
