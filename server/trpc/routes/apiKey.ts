import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import { generateApiKey } from "@/lib/apiKey";
import { logAudit } from "@/server/audit/log";
import { invalidateApiKey } from "@/server/cache/apiKeys";
import { apiKeys } from "@/server/db/schema";
import {
  apiKeyIdInput,
  createApiKeyInput,
  listApiKeysInput,
} from "../schemas/apiKey";
import { createTRPCRouter, requireRole } from "../trpc";

// The ONLY columns that may leave the server. `hashedKey` is deliberately missing.
const publicColumns = {
  id: apiKeys.id,
  projectId: apiKeys.projectId,
  environment: apiKeys.environment,
  name: apiKeys.name,
  keyPrefix: apiKeys.keyPrefix,
  createdAt: apiKeys.createdAt,
  revokedAt: apiKeys.revokedAt,
};

// Audit snapshots hold public fields only: the hash is picked out by omission
const toPublic = (row: typeof apiKeys.$inferSelect) => ({
  id: row.id,
  projectId: row.projectId,
  environment: row.environment,
  name: row.name,
  keyPrefix: row.keyPrefix,
  createdAt: row.createdAt,
  revokedAt: row.revokedAt,
});

export const apiKeyRouter = createTRPCRouter({
  list: requireRole("admin")
    .input(listApiKeysInput)
    .query(({ ctx, input }) =>
      ctx.db
        .select(publicColumns)
        .from(apiKeys)
        .where(
          ctx.tenant.byProject(
            apiKeys.projectId,
            input?.projectId
              ? eq(apiKeys.projectId, input.projectId)
              : undefined,
          ),
        )
        .orderBy(apiKeys.id),
    ),

  // The plaintext key is returned only once, when the key is created.
  create: requireRole("admin")
    .input(createApiKeyInput)
    .mutation(async ({ ctx, input }) => {
      // Prevents an admin from creating keys for another tenant's project.
      await ctx.tenant.assertProject(input.projectId);

      const { plaintext, hashedKey, keyPrefix } = generateApiKey(
        input.environment,
      );

      const created = await ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(apiKeys)
          .values({
            projectId: input.projectId,
            environment: input.environment,
            name: input.name,
            keyPrefix,
            hashedKey,
          })
          .returning(publicColumns); // no hash, no plaintext in the audit log
        await logAudit({
          ctx,
          tx,
          action: "api_key.create",
          entity: "api_key",
          after: row,
        });
        return row;
      });

      return { ...created, key: plaintext };
    }),

  revoke: requireRole("admin")
    .input(apiKeyIdInput)
    .mutation(async ({ ctx, input }) => {
      const row = await ctx.db.transaction(async (tx) => {
        const [before] = await tx
          .select(publicColumns)
          .from(apiKeys)
          .where(
            ctx.tenant.byProject(apiKeys.projectId, eq(apiKeys.id, input.id)),
          )
          .for("update");

        // Same answer for a missing key and another tenant's key, so neither is revealed.
        if (!before) throw new TRPCError({ code: "NOT_FOUND" });

        const [updated] = await tx
          .update(apiKeys)
          .set({
            // A repeated revoke keeps the original timestamp.
            revokedAt: sql`coalesce(${apiKeys.revokedAt}, now())`,
          })
          .where(eq(apiKeys.id, input.id))
          .returning(); // the hash is needed to drop the cache entry

        // A repeated revoke changes nothing, so it is not logged
        if (!before.revokedAt) {
          await logAudit({
            ctx,
            tx,
            action: "api_key.revoke",
            entity: "api_key",
            before,
            after: toPublic(updated),
          });
        }
        return updated;
      });

      await invalidateApiKey(row.hashedKey);

      return toPublic(row); // hashedKey must never leave the server
    }),

  // Creates a replacement key and revokes the old one.
  rotate: requireRole("admin")
    .input(apiKeyIdInput)
    .mutation(async ({ ctx, input }) => {
      const { oldHashedKey, ...result } = await ctx.db.transaction(
        async (tx) => {
          // The row lock stops two concurrent rotations of the same key.
          const [old] = await tx
            .select()
            .from(apiKeys)
            .where(
              ctx.tenant.byProject(apiKeys.projectId, eq(apiKeys.id, input.id)),
            )
            .limit(1)
            .for("update");

          if (!old) throw new TRPCError({ code: "NOT_FOUND" });

          if (old.revokedAt) {
            throw new TRPCError({
              code: "CONFLICT",
              message: "This key is already revoked",
            });
          }

          const { plaintext, hashedKey, keyPrefix } = generateApiKey(
            old.environment,
          );

          const [created] = await tx
            .insert(apiKeys)
            .values({
              projectId: old.projectId,
              environment: old.environment,
              name: old.name,
              keyPrefix,
              hashedKey,
            })
            .returning(publicColumns);

          await tx
            .update(apiKeys)
            .set({ revokedAt: sql`now()` })
            .where(eq(apiKeys.id, old.id));

          await logAudit({
            ctx,
            tx,
            action: "api_key.rotate",
            entity: "api_key",
            before: toPublic(old),
            after: created,
          });

          return {
            ...created,
            key: plaintext,
            rotatedFromId: old.id,
            oldHashedKey: old.hashedKey, // internal: stripped before returning
          };
        },
      );

      await invalidateApiKey(oldHashedKey); // after COMMIT, never inside the transaction

      return result;
    }),
});
