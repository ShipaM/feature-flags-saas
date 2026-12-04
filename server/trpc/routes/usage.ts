import { desc, eq, sql } from "drizzle-orm";
import { flushUsage } from "@/server/billing/usage";
import { organizations, projects, usageDaily } from "@/server/db/schema";
import { PLANS, USAGE_WARNING_RATIO } from "@/shared/constants/plans";
import { createTRPCRouter, requireRole } from "../trpc";

const HISTORY_MONTHS = 6;

export const usageRouter = createTRPCRouter({
  // Billing belongs to the owner. The organization comes from the session
  summary: requireRole("owner").query(async ({ ctx }) => {
    const own = ctx.tenant.byOrg(projects.organizationId);
    const ids = await ctx.db
      .select({ id: projects.id })
      .from(projects)
      .where(own);

    // If Redis is down, still show what is already saved, and say so
    let upToDate = true;
    try {
      await flushUsage(ids.map((p) => p.id));
    } catch (error) {
      upToDate = false;
      console.error("[usage] flush failed:", (error as Error).message);
    }

    const [org] = await ctx.db
      .select({ plan: organizations.plan })
      .from(organizations)
      .where(eq(organizations.id, ctx.tenant.orgId));

    const total = sql<number>`sum(${usageDaily.reads})`.mapWith(Number);
    const month = sql<string>`to_char(${usageDaily.day}, 'YYYY-MM')`;
    const currentMonth = new Date().toISOString().slice(0, 7);

    const months = await ctx.db
      .select({ month, reads: total })
      .from(usageDaily)
      .innerJoin(projects, eq(projects.id, usageDaily.projectId))
      .where(own)
      .groupBy(month)
      .orderBy(desc(month))
      .limit(HISTORY_MONTHS);

    const days = await ctx.db
      .select({ day: usageDaily.day, reads: total })
      .from(usageDaily)
      .innerJoin(projects, eq(projects.id, usageDaily.projectId))
      .where(
        ctx.tenant.byOrg(
          projects.organizationId,
          sql`to_char(${usageDaily.day}, 'YYYY-MM') = ${currentMonth}`,
        ),
      )
      .groupBy(usageDaily.day)
      .orderBy(desc(usageDaily.day));

    const plan = PLANS[org.plan];
    const used = months.find((m) => m.month === currentMonth)?.reads ?? 0;
    const status: "ok" | "warning" | "exceeded" =
      used > plan.monthlyReads
        ? "exceeded"
        : used >= plan.monthlyReads * USAGE_WARNING_RATIO
          ? "warning"
          : "ok";

    return {
      plan: plan.label,
      limit: plan.monthlyReads,
      month: currentMonth,
      used,
      status,
      upToDate,
      days,
      // Calculated statements, no money is charged. Past months use the current plan's limit
      statements: months.map((m) => ({
        ...m,
        over: Math.max(0, m.reads - plan.monthlyReads),
      })),
    };
  }),
});
