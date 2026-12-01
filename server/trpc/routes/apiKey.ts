import { TRPCError } from "@trpc/server";
import { eq, sql } from "drizzle-orm";
import { generateApiKey } from "@/lib/apiKey";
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
  type: apiKeys.type,
  name: apiKeys.name,
  keyPrefix: apiKeys.keyPrefix,
  createdAt: apiKeys.createdAt,
  revokedAt: apiKeys.revokedAt,
};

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

      const [created] = await ctx.db
        .insert(apiKeys)
        .values({
          projectId: input.projectId,
          environment: input.environment,
          type: input.type,
          name: input.name,
          keyPrefix,
          hashedKey,
        })
        .returning(publicColumns);

      return { ...created, key: plaintext };
    }),

  revoke: requireRole("admin")
    .input(apiKeyIdInput)
    .mutation(async ({ ctx, input }) => {
      const [row] = await ctx.db
        .update(apiKeys)
        .set({
          // A repeated revoke keeps the original timestamp.
          revokedAt: sql`coalesce(${apiKeys.revokedAt}, now())`,
        })
        .where(
          ctx.tenant.byProject(apiKeys.projectId, eq(apiKeys.id, input.id)),
        )
        // The hash is needed to drop the cache entry.
        .returning({ ...publicColumns, hashedKey: apiKeys.hashedKey });

      // Same answer for a missing key and another tenant's key, so neither is revealed.
      if (!row) throw new TRPCError({ code: "NOT_FOUND" });

      const { hashedKey, ...revoked } = row; // hashedKey must never leave the server
      await invalidateApiKey(hashedKey);

      return revoked;
    }),

  // Creates a replacement key and revokes the old one.
  rotate: requireRole("admin")
    .input(apiKeyIdInput)
    .mutation(async ({ ctx, input }) => {
      const { oldHashedKey, ...result } = await ctx.db.transaction(async (tx) => {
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
            type: old.type,
            name: old.name,
            keyPrefix,
            hashedKey,
          })
          .returning(publicColumns);

        await tx
          .update(apiKeys)
          .set({ revokedAt: sql`now()` })
          .where(eq(apiKeys.id, old.id));

        return {
          ...created,
          key: plaintext,
          rotatedFromId: old.id,
          oldHashedKey: old.hashedKey, // internal: stripped before returning
        };
      });

      await invalidateApiKey(oldHashedKey); // after COMMIT, never inside the transaction

      return result;
    }),
});
