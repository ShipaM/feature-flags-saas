import { TRPCError } from "@trpc/server";
import { and, eq, sql } from "drizzle-orm";
import { invalidateFlags } from "@/server/cache/flags";
import { FLAGS_DEFAULT_PER_PAGE } from "@/server/constants/pagination";
import { isUniqueViolation } from "@/server/db/errors";
import { flags } from "@/server/db/schema";
import {
  copyFlagInput,
  createFlagInput,
  flagIdInput,
  toggleFlagInput,
  listFlagsInput,
  updateFlagInput,
} from "../schemas/flag";
import { createTRPCRouter, requireRole, tenantProcedure } from "../trpc";
import { logAudit } from "@/server/audit/log";

export const flagRouter = createTRPCRouter({
  list: tenantProcedure.input(listFlagsInput).query(async ({ ctx, input }) => {
    const isReadonly = ctx.session.user.role === "readonly";

    // Readonly users can only see production flags
    const env = isReadonly ? "prod" : input?.environment;
    const page = input?.page ?? 1;
    const perPage = input?.perPage ?? FLAGS_DEFAULT_PER_PAGE;

    const where = ctx.tenant.byProject(
      flags.projectId,
      input?.projectId ? eq(flags.projectId, input.projectId) : undefined,
      env ? eq(flags.environment, env) : undefined,
    );

    const [items, total] = await Promise.all([
      ctx.db
        .select()
        .from(flags)
        .where(where)
        .orderBy(flags.id)
        .limit(perPage)
        .offset((page - 1) * perPage),
      ctx.db.$count(flags, where),
    ]);

    return { items, total, page, perPage };
  }),

  create: requireRole("admin")
    .input(createFlagInput)
    .mutation(async ({ ctx, input }) => {
      // Prevent creating flags in another tenant's project
      await ctx.tenant.assertProject(input.projectId);
      try {
        // Flag + audit row are written in ONE transaction: both or none
        const created = await ctx.db.transaction(async (tx) => {
          const [row] = await tx.insert(flags).values(input).returning();
          await logAudit({
            ctx,
            tx,
            action: "flag.create",
            entity: "flag",
            before: null,
            after: row,
          });
          return row;
        });
        await invalidateFlags(created.projectId, created.environment);
        return created;
      } catch (e) {
        if (isUniqueViolation(e)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: `Flag "${input.key}" already exists in ${input.environment}`,
          });
        }
        throw e;
      }
    }),

  update: requireRole("admin")
    .input(updateFlagInput)
    .mutation(async ({ ctx, input }) => {
      const { id: flagId, ...changes } = input;
      const updated = await ctx.db.transaction(async (tx) => {
        // 1) Read the "before" snapshot and lock the row
        const [before] = await tx
          .select()
          .from(flags)
          .where(ctx.tenant.byProject(flags.projectId, eq(flags.id, flagId)))
          .for("update");
        if (!before) throw new TRPCError({ code: "NOT_FOUND" });

        // 2) Apply the change. Use the DB clock so updatedAt is comparable with DEFAULT now()
        const [after] = await tx
          .update(flags)
          .set({ ...changes, updatedAt: sql`now()` })
          .where(eq(flags.id, flagId))
          .returning();

        // 3) Write the audit row in the same transaction
        const rolloutChanged =
          changes.rollout !== undefined && changes.rollout !== before.rollout;
        await logAudit({
          ctx,
          tx,
          action: rolloutChanged ? "flag.rollout_change" : "flag.update",
          entity: "flag",
          before,
          after,
        });
        return after;
      });

      await invalidateFlags(updated.projectId, updated.environment);
      return updated;
    }),

  // Turn a flag on or off (sets the given state, so a repeat is a no-op)
  toggle: requireRole("admin")
    .input(toggleFlagInput)
    .mutation(async ({ ctx, input }) => {
      const result = await ctx.db.transaction(async (tx) => {
        // Hide both missing and unauthorized flags as NOT_FOUND
        const [before] = await tx
          .select()
          .from(flags)
          .where(ctx.tenant.byProject(flags.projectId, eq(flags.id, input.id)))
          .for("update");
        if (!before) throw new TRPCError({ code: "NOT_FOUND" });
        // Already in the requested state: no write, no audit entry
        if (before.enabled === input.enabled)
          return { flag: before, changed: false };
        const [after] = await tx
          .update(flags)
          .set({ enabled: input.enabled, updatedAt: sql`now()` })
          .where(eq(flags.id, input.id))
          .returning();

        await logAudit({
          ctx,
          tx,
          action: "flag.toggle",
          entity: "flag",
          before,
          after,
        });
        return { flag: after, changed: true };
      });
      if (result.changed)
        await invalidateFlags(result.flag.projectId, result.flag.environment);
      return result.flag;
    }),

  delete: requireRole("admin")
    .input(flagIdInput)
    .mutation(async ({ ctx, input }) => {
      const deleted = await ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .delete(flags)
          .where(ctx.tenant.byProject(flags.projectId, eq(flags.id, input.id)))
          .returning(); // the whole deleted row = our "before" snapshot

        // Hide both missing and unauthorized flags as NOT_FOUND
        if (!row) throw new TRPCError({ code: "NOT_FOUND" });

        await logAudit({
          ctx,
          tx,
          action: "flag.delete",
          entity: "flag",
          before: row,
          after: null,
        });
        return row;
      });
      await invalidateFlags(deleted.projectId, deleted.environment);
      return { id: deleted.id };
    }),

  copyToEnvironment: requireRole("admin")
    .input(copyFlagInput)
    .mutation(async ({ ctx, input }) => {
      const copied = await ctx.db.transaction(async (tx) => {
        // 1) Source flag, scoped to my organization
        const [source] = await tx
          .select()
          .from(flags)
          .where(ctx.tenant.byProject(flags.projectId, eq(flags.id, input.id)))
          .for("update");
        if (!source) throw new TRPCError({ code: "NOT_FOUND" });
        if (source.environment === input.targetEnvironment) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Choose a different environment",
          });
        }

        // 2) Current state of the target (null if the flag does not exist there yet)
        const [before = null] = await tx
          .select()
          .from(flags)
          .where(
            and(
              eq(flags.projectId, source.projectId),
              eq(flags.key, source.key),
              eq(flags.environment, input.targetEnvironment),
            ),
          )
          .for("update");

        // 3) Create or overwrite the target flag
        const values = {
          enabled: source.enabled,
          rollout: source.rollout,
          description: source.description,
        };
        const [after] = await tx
          .insert(flags)
          .values({
            ...values,
            projectId: source.projectId,
            key: source.key,
            environment: input.targetEnvironment,
          })
          .onConflictDoUpdate({
            target: [flags.projectId, flags.key, flags.environment],
            set: { ...values, updatedAt: sql`now()` },
          })
          .returning();

        // 4) Audit in the same transaction
        await logAudit({
          ctx,
          tx,
          action: "flag.environment_override",
          entity: "flag",
          before,
          after,
        });
        return after;
      });

      await invalidateFlags(copied.projectId, copied.environment);
      return copied;
    }),
});
