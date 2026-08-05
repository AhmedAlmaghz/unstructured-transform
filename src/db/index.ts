import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

const globalForDb = globalThis as typeof globalThis & {
  __dbPool?: Pool;
};

// Configure pool for serverless environment (Vercel)
const pool =
  globalForDb.__dbPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    // For Vercel Postgres or Neon with SSL
    ssl: databaseUrl.includes("sslmode=require") || 
         databaseUrl.includes("neon.tech") || 
         databaseUrl.includes("vercel-storage.com")
      ? { rejectUnauthorized: false }
      : undefined,
  });

// Cache pool in development to prevent too many connections
if (process.env.NODE_ENV !== "production") {
  globalForDb.__dbPool = pool;
}

export { pool };
export const db = drizzle(pool);
