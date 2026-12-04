import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/cron/usage/route";
import type { SessionUser } from "@/server/auth/session";
import { flushUsage } from "@/server/billing/usage";
import { redis } from "@/server/cache/redis";
import { countFlagRead, usageKey } from "@/server/cache/usage";
import { db } from "@/server/db/client";
import { organizations, projects, usageDaily, users } from "@/server/db/schema";
import { appRouter } from "@/server/trpc/router";
import { createCallerFactory } from "@/server/trpc/trpc";
import { resetTables } from "@/tests/reset-tables";

const createCaller = createCallerFactory(appRouter);
const as = (user: SessionUser) =>
  createCaller({ db, session: { user }, headers: new Headers() });

let owner: SessionUser;
let admin: SessionUser;
let outsider: SessionUser;
let projectId: number;

beforeEach(async () => {
  if (redis.status !== "ready")
    await new Promise((done) => redis.once("ready", done));
  await redis.flushdb(); // the test Redis database (/1)
  await resetTables(db, "organizations, users, projects, usage_daily");
  const [a, b] = await db
    .insert(organizations)
    .values([{ name: "A" }, { name: "B" }])
    .returning();
  [owner, admin, outsider] = await db
    .insert(users)
    .values([
      { organizationId: a.id, name: "o", email: "o@t.test", role: "owner" },
      { organizationId: a.id, name: "a", email: "a@t.test", role: "admin" },
      { organizationId: b.id, name: "x", email: "x@t.test", role: "owner" },
    ])
    .returning({
      id: users.id,
      email: users.email,
      role: users.role,
      organizationId: users.organizationId,
    });
  [{ id: projectId }] = await db
    .insert(projects)
    .values({ organizationId: a.id, name: "p" })
    .returning();
});

describe("usage and billing", () => {
  it("saves the counters once, however often it runs", async () => {
    await countFlagRead(projectId);
    await countFlagRead(projectId);
    await flushUsage([projectId]);
    await flushUsage([projectId]);

    expect(await db.select().from(usageDaily)).toMatchObject([
      { projectId, reads: 2 },
    ]);
  });

  it("never lowers a saved number if Redis loses its data", async () => {
    await redis.set(usageKey(projectId), "50");
    await flushUsage([projectId]);
    await redis.set(usageKey(projectId), "1");
    await flushUsage([projectId]);

    expect((await db.select().from(usageDaily))[0].reads).toBe(50);
  });

  it("is visible to the owner only", async () => {
    await expect(as(admin).usage.summary()).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("shows an organization only its own reads", async () => {
    await countFlagRead(projectId);

    expect(await as(owner).usage.summary()).toMatchObject({
      plan: "Free",
      used: 1,
      status: "ok",
    });
    expect(await as(outsider).usage.summary()).toMatchObject({
      used: 0,
      days: [],
      statements: [],
    });
  });

  it("reports a warning, then an exceeded limit, and follows the plan", async () => {
    await redis.set(usageKey(projectId), "80000");
    expect((await as(owner).usage.summary()).status).toBe("warning");

    await redis.set(usageKey(projectId), "100001");
    const over = await as(owner).usage.summary();
    expect(over.status).toBe("exceeded");
    expect(over.statements[0].over).toBe(1);

    await db
      .update(organizations)
      .set({ plan: "pro" })
      .where(eq(organizations.id, owner.organizationId));
    expect((await as(owner).usage.summary()).status).toBe("ok");
  });

  it("protects the cron route with CRON_SECRET", async () => {
    const call = (authorization?: string) =>
      GET(
        new Request("http://t.test/api/cron/usage", {
          headers: authorization ? { authorization } : {},
        }),
      );
    delete process.env.CRON_SECRET;
    expect((await call("Bearer undefined")).status).toBe(401);

    process.env.CRON_SECRET = "test-cron-secret-123";
    expect((await call()).status).toBe(401);
    expect((await call("Bearer wrong")).status).toBe(401);
    await countFlagRead(projectId);
    const ok = await call("Bearer test-cron-secret-123");
    expect(await ok.json()).toEqual({ saved: 1 });
    delete process.env.CRON_SECRET;
  });
});
