import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import {
  acceptInvitation,
  InvalidInvitationError,
} from "@/server/auth/invitation";
import type { SessionUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import {
  auditLogs,
  invitations,
  organizations,
  users,
} from "@/server/db/schema";
import { appRouter } from "@/server/trpc/router";
import { createCallerFactory } from "@/server/trpc/trpc";
import { resetTables } from "@/tests/reset-tables";

const createCaller = createCallerFactory(appRouter);
const as = (user: SessionUser) =>
  createCaller({ db, session: { user }, headers: new Headers() });

let owner: SessionUser;
let admin: SessionUser;
let outsider: SessionUser; // owner of another organization

const accept = (token: string) =>
  acceptInvitation({ token, name: "New", password: "correct-horse-battery" });
const invite = (email = "new@t.test") =>
  as(owner).invitation.create({ email, role: "developer" });

beforeEach(async () => {
  await resetTables(
    db,
    "organizations, users, accounts, invitations, audit_logs",
  );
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
});

describe("invitations", () => {
  it("only the owner can invite", async () => {
    await expect(
      as(admin).invitation.create({ email: "n@t.test", role: "developer" }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("cannot invite an owner or a registered email", async () => {
    await expect(
      as(owner).invitation.create({
        email: "n@t.test",
        role: "owner" as never,
      }),
    ).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
    await expect(invite("x@t.test")).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("stores only the hash and keeps secrets out of the audit log", async () => {
    const { token } = await invite();
    const stored = JSON.stringify([
      await db.select().from(invitations),
      await db.select().from(auditLogs),
    ]);
    expect(stored).not.toContain(token);
  });

  it("adds the user to the inviting organization with the chosen role, once", async () => {
    const { token } = await invite();
    const user = await accept(token);
    const [row] = await db.select().from(users).where(eq(users.id, user.id));
    expect(row).toMatchObject({
      organizationId: owner.organizationId,
      role: "developer",
      email: "new@t.test",
    });
    await expect(accept(token)).rejects.toBeInstanceOf(InvalidInvitationError);
    const actions = (
      await db.select().from(auditLogs).orderBy(auditLogs.id)
    ).map((r) => r.action);
    expect(actions).toEqual(["invitation.create", "invitation.accept"]);
  });

  it("rejects revoked, replaced and expired links", async () => {
    const first = await invite();
    const second = await invite(); // replaces the first
    await expect(accept(first.token)).rejects.toBeInstanceOf(
      InvalidInvitationError,
    );
    await as(owner).invitation.revoke({ id: second.id });
    await expect(accept(second.token)).rejects.toBeInstanceOf(
      InvalidInvitationError,
    );
    const third = await invite();
    await db
      .update(invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitations.id, third.id));
    await expect(accept(third.token)).rejects.toBeInstanceOf(
      InvalidInvitationError,
    );
  });

  it("is isolated between organizations", async () => {
    const { id } = await invite();
    expect(await as(outsider).invitation.list()).toEqual([]);
    await expect(as(outsider).invitation.revoke({ id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(await as(owner).invitation.list()).toHaveLength(1);
  });
});
