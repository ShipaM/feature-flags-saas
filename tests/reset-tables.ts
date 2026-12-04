import { sql } from "drizzle-orm";
import type { db as Db } from "@/server/db/client";

// TESTS ONLY. audit_logs refuses TRUNCATE, so the trigger is switched off inside one
// transaction and back on before it commits. If anything fails, the rollback restores it.
export async function resetTables(db: typeof Db, tables: string) {
  await db.transaction(async (tx) => {
    await tx.execute(
      sql`ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_no_truncate`,
    );
    await tx.execute(sql.raw(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`));
    await tx.execute(
      sql`ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_no_truncate`,
    );
  });
}
