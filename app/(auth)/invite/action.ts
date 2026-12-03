"use server";
import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth/config";
import { acceptInvitation, InvalidInvitationError } from "@/server/auth/invitation";
import { checkRateLimit } from "@/server/cache/rateLimit";
import { INVITE_ACCEPT_LIMIT, INVITE_ACCEPT_WINDOW_SECONDS } from "@/server/constants/rateLimit";
import { isUniqueViolation } from "@/server/db/errors";
import { acceptInviteSchema } from "@/shared/schemas/invitation";

export type InviteState = { error?: string; name?: string };

export async function acceptInviteAction(
  _prev: InviteState | null,
  formData: FormData,
): Promise<InviteState> {
  const raw = {
    token: formData.get("token")?.toString() ?? "",
    name: formData.get("name")?.toString() ?? "",
    password: formData.get("password")?.toString() ?? "",
  };
  const fail = (error: string) => ({ error, name: raw.name });

  const parsed = acceptInviteSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const requestHeaders = await headers();
  const ip = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = await checkRateLimit(`invite:${ip}`, INVITE_ACCEPT_LIMIT, INVITE_ACCEPT_WINDOW_SECONDS);
  if (!limit.allowed) return fail("Too many attempts. Try later.");

  let email: string;
  try {
    ({ email } = await acceptInvitation(parsed.data));
  } catch (error) {
    if (error instanceof InvalidInvitationError) {
      return fail("This invitation is not valid anymore. Ask for a new link.");
    }
    if (isUniqueViolation(error)) return fail("This email is already registered");
    throw error;
  }

  try {
    await auth.api.signInEmail({
      body: { email, password: parsed.data.password },
      headers: requestHeaders,
    });
  } catch (error) {
    if (error instanceof APIError) redirect("/login");
    throw error;
  }

  redirect("/projects");
}
