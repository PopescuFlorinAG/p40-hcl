import { createApp } from "./app";
import { loadEnv } from "./config/env";
import { createPool } from "./db/pool";

const env = loadEnv();
const pool = createPool(env.DATABASE_URL);

const app = createApp({
  pool,
  sessionSecret: env.SESSION_SECRET,
  isProduction: env.NODE_ENV === "production",
});

app.listen(env.PORT, () => {
  console.log(`P40 HCL server listening on port ${env.PORT} (${env.NODE_ENV})`);
});
