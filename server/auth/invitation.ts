import { createHash, randomBytes } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db/client"; // not "@/server/db": tests run outside Next.js
import { accounts, auditLogs, invitations, users } from "@/server/db/schema";
import type { AcceptInviteInput } from "@/shared/schemas/invitation";

export const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const hashInviteToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** The token goes into the link and is shown once; only its hash is stored. */
export function generateInviteToken() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
}

export class InvalidInvitationError extends Error {}

// Creates the user inside the inviting organization. One transaction: all or nothing.
// Throws InvalidInvitationError, or a unique violation if the email is taken.
export async function acceptInvitation(input: AcceptInviteInput) {
  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    // The row lock stops two people using the same link at once
    const [invite] = await tx
      .select()
      .from(invitations)
      .where(
        and(
          eq(invitations.tokenHash, hashInviteToken(input.token)),
          isNull(invitations.acceptedAt),
          isNull(invitations.revokedAt),
          gt(invitations.expiresAt, sql`now()`),
        ),
      )
      .for("update");
    // One answer for unknown, used, revoked and expired
    if (!invite) throw new InvalidInvitationError();

    const [user] = await tx
      .insert(users)
      .values({
        organizationId: invite.organizationId, // from the invitation, never from input
        role: invite.role,
        email: invite.email,
        name: input.name,
      })
      .returning({ id: users.id, email: users.email, role: users.role });

    await tx.insert(accounts).values({
      userId: user.id,
      accountId: String(user.id),
      providerId: "credential",
      password: passwordHash,
    });

    await tx
      .update(invitations)
      .set({ acceptedAt: sql`now()` })
      .where(eq(invitations.id, invite.id));

    await tx.insert(auditLogs).values({
      organizationId: invite.organizationId,
      actorId: user.id,
      action: "invitation.accept",
      entity: "invitation",
      before: null,
      after: { id: invite.id, email: user.email, role: user.role },
    });

    return user;
  });
}
