import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { flags, organizations, projects, users } from "@/server/db/schema";
import { appRouter } from "@/server/trpc/router";
import { createCallerFactory } from "@/server/trpc/trpc";
import { resetTables } from "@/tests/reset-tables";

const createCaller = createCallerFactory(appRouter);

const as = (user: SessionUser) =>
  createCaller({ db, session: { user }, headers: new Headers() });

let userA: SessionUser;
let userB: SessionUser;
let projectB: number;
let flagA: number;
let flagB: number;

beforeAll(async () => {
  // Start with a clean database and predictable IDs
  await resetTables(
    db,
    "organizations, users, sessions, accounts, verifications, projects, flags, api_keys, audit_logs",
  );

  const [orgA, orgB] = await db
    .insert(organizations)
    .values([{ name: "Org A" }, { name: "Org B" }])
    .returning();

  const [pA, pB] = await db
    .insert(projects)
    .values([
      { organizationId: orgA.id, name: "A app" },
      { organizationId: orgB.id, name: "B app" },
    ])
    .returning();

  projectB = pB.id;

  [userA, userB] = await db
    .insert(users)
    .values([
      { organizationId: orgA.id, name: "A", email: "a@a.test", role: "owner" },
      { organizationId: orgB.id, name: "B", email: "b@b.test", role: "owner" },
    ])
    .returning({
      id: users.id,
      email: users.email,
      role: users.role,
      organizationId: users.organizationId,
    });

  const [fA, fB] = await db
    .insert(flags)
    .values([
      { projectId: pA.id, key: "a-flag", environment: "prod", enabled: false },
      { projectId: pB.id, key: "b-flag", environment: "prod", enabled: false },
    ])
    .returning();

  flagA = fA.id;
  flagB = fB.id;
});

afterAll(async () => {
  await db.$client.end();
});

describe("cross-tenant access is impossible", () => {
  it("list: A видит только свои флаги", async () => {
    const { items: list } = await as(userA).flag.list();

    expect(list.map((f) => f.id)).toEqual([flagA]);
  });

  it("toggle: A не может переключить флаг B, подставив его id", async () => {
    await expect(
      as(userA).flag.toggle({ id: flagB, enabled: true }),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const [row] = await db.select().from(flags).where(eq(flags.id, flagB));
    expect(row.enabled).toBe(false);
  });

  it("delete: A не может удалить флаг B", async () => {
    await expect(as(userA).flag.delete({ id: flagB })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const rows = await db.select().from(flags).where(eq(flags.id, flagB));
    expect(rows).toHaveLength(1);
  });

  it("create: A не может создать флаг в проекте B", async () => {
    await expect(
      as(userA).flag.create({
        projectId: projectB,
        key: "evil",
        environment: "prod",
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("project.byId: A не видит проект B", async () => {
    await expect(
      as(userA).project.byId({ id: projectB }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("organizationId из тела запроса игнорируется", async () => {
    const created = await as(userA).project.create({
      name: "sneaky",
      organizationId: userB.organizationId, // forged by the client
    } as never);

    expect(created.organizationId).toBe(userA.organizationId);
  });

  it("контроль: B может переключить свой флаг", async () => {
    const updated = await as(userB).flag.toggle({ id: flagB, enabled: true });

    expect(updated.enabled).toBe(true);
  });
});
