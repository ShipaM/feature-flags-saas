import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { logAudit } from "@/server/audit/log";
import { projects } from "@/server/db/schema";
import { idInput } from "../schemas/common";
import { createProjectInput } from "../schemas/project";
import { createTRPCRouter, requireRole, tenantProcedure } from "../trpc";

export const projectRouter = createTRPCRouter({
  list: tenantProcedure.query(({ ctx }) =>
    ctx.db
      .select()
      .from(projects)
      .where(ctx.tenant.byOrg(projects.organizationId))
      .orderBy(projects.id),
  ),

  byId: tenantProcedure.input(idInput).query(async ({ ctx, input }) => {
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
    .input(createProjectInput)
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
