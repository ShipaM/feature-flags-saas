import { sql } from "drizzle-orm";
import { USAGE_RETENTION_DAYS, usageKey } from "@/server/cache/usage";
import { redis } from "@/server/cache/redis";
import { db } from "@/server/db/client";
import { usageDaily } from "@/server/db/schema";

const DAY_MS = 24 * 60 * 60 * 1000;

// Copies the daily Redis counters into Postgres. Safe to run any number of times:
// a counter holds the total of its day, and a saved number never goes down.
export async function flushUsage(projectIds: number[], now: Date = new Date()) {
  let saved = 0;
  for (const projectId of projectIds) {
    const dates = Array.from(
      { length: USAGE_RETENTION_DAYS },
      (_, i) => new Date(now.getTime() - i * DAY_MS),
    );
    const values = await redis.mget(dates.map((d) => usageKey(projectId, d)));
    const rows = dates.flatMap((d, i) => {
      const reads = Number(values[i]);
      return reads > 0
        ? [{ projectId, day: d.toISOString().slice(0, 10), reads }]
        : [];
    });
    if (rows.length === 0) continue;

    await db
      .insert(usageDaily)
      .values(rows)
      .onConflictDoUpdate({
        target: [usageDaily.projectId, usageDaily.day],
        set: { reads: sql`greatest(${usageDaily.reads}, excluded.reads)` },
      });
    saved += rows.length;
  }
  return saved;
}
