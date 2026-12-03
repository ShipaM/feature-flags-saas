import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { logAudit } from "@/server/audit/log";
import { projects } from "@/server/db/schema";
import { id } from "../schemas/common";
import { createTRPCRouter, requireRole, tenantProcedure } from "../trpc";

export const projectRouter = createTRPCRouter({
  list: tenantProcedure.query(({ ctx }) =>
    ctx.db
      .select()
      .from(projects)
      .where(ctx.tenant.byOrg(projects.organizationId))
      .orderBy(projects.id),
  ),

  byId: tenantProcedure
    .input(z.object({ id }))
    .query(async ({ ctx, input }) => {
      const [project] = await ctx.db
        .select()
        .from(projects)
        .where(
          ctx.tenant.byOrg(projects.organizationId, eq(projects.id, input.id)),
        )
        .limit(1);

      // Hide missing and unauthorized projects as NOT_FOUND
      if (!project) throw new TRPCError({ code: "NOT_FOUND" });

      return project;
    }),

  create: requireRole("admin")
    .input(z.object({ name: z.string().min(1).max(255) }))
    .mutation(({ ctx, input }) =>
      // Project + audit row are written in ONE transaction
      ctx.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(projects)
          .values({ name: input.name, organizationId: ctx.tenant.orgId })
          .returning();
        await logAudit({
          ctx,
          tx,
          action: "project.create",
          entity: "project",
          after: created,
        });
        return created;
      }),
    ),
});
