import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { env } from "../env"; // relative: used outside Next.js (tests, scripts)
import { safeQueryLogger } from "./safeLogger";

let connection: Sql;

if (process.env.NODE_ENV === "production") {
  connection = postgres(env.DATABASE_URL);
} else {
  // Hot reload re-evaluates this file; keep one connection on `global`
  // so dev does not open a new pool on every reload.
  const globalConnection = global as typeof globalThis & {
    connection?: Sql;
  };

  if (!globalConnection.connection) {
    globalConnection.connection = postgres(env.DATABASE_URL);
  }

  connection = globalConnection.connection;
}

export const db = drizzle({
  client: connection,
  // SQL text only (no parameter values), and only when DRIZZLE_LOG=1 is set on purpose.
  logger: process.env.DRIZZLE_LOG === "1" ? safeQueryLogger() : false,
});
