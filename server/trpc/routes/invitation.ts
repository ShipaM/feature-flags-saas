import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { logAudit } from "@/server/audit/log";
import {
  generateInviteToken,
  INVITATION_TTL_MS,
} from "@/server/auth/invitation";
import { invitations, users } from "@/server/db/schema";
import { inviteSchema } from "@/shared/schemas/invitation";
import { z } from "zod";
import { id } from "../schemas/common";
import { createTRPCRouter, requireRole } from "../trpc";

// tokenHash is deliberately missing: it never leaves the server
const publicColumns = {
  id: invitations.id,
  email: invitations.email,
  role: invitations.role,
  createdAt: invitations.createdAt,
  expiresAt: invitations.expiresAt,
};

const pending = [
  isNull(invitations.acceptedAt),
  isNull(invitations.revokedAt),
  gt(invitations.expiresAt, sql`now()`),
];

export const invitationRouter = createTRPCRouter({
  list: requireRole("owner").query(({ ctx }) =>
    ctx.db
      .select(publicColumns)
      .from(invitations)
      .where(ctx.tenant.byOrg(invitations.organizationId, ...pending))
      .orderBy(desc(invitations.id)),
  ),

  create: requireRole("owner")
    .input(inviteSchema)
    .mutation(async ({ ctx, input }) => {
      const [existing] = await ctx.db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, input.email))
        .limit(1);
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This email is already registered",
        });
      }

      const { token, tokenHash } = generateInviteToken();

      const created = await ctx.db.transaction(async (tx) => {
        // A new link replaces the older pending one for the same email
        await tx
          .update(invitations)
          .set({ revokedAt: sql`now()` })
          .where(
            ctx.tenant.byOrg(
              invitations.organizationId,
              eq(invitations.email, input.email),
              ...pending,
            ),
          );
        const [row] = await tx
          .insert(invitations)
          .values({
            organizationId: ctx.tenant.orgId,
            email: input.email,
            role: input.role,
            tokenHash,
            createdBy: ctx.session.user.id,
            expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
          })
          .returning(publicColumns);
        await logAudit({
          ctx,
          tx,
          action: "invitation.create",
          entity: "invitation",
          after: row,
        });
        return row;
      });

      return { ...created, token };
    }),

  revoke: requireRole("owner")
    .input(z.object({ id }))
    .mutation(({ ctx, input }) =>
      ctx.db.transaction(async (tx) => {
        const [row] = await tx
          .update(invitations)
          .set({ revokedAt: sql`now()` })
          .where(
            and(
              ctx.tenant.byOrg(
                invitations.organizationId,
                eq(invitations.id, input.id),
                ...pending,
              ),
            ),
          )
          .returning(publicColumns);
        // Missing, finished and another tenant's invitation look the same
        if (!row) throw new TRPCError({ code: "NOT_FOUND" });
        await logAudit({
          ctx,
          tx,
          action: "invitation.revoke",
          entity: "invitation",
          before: row,
        });
        return { id: row.id };
      }),
    ),
});
