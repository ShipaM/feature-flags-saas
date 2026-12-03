import { z } from "zod";
import { signupSchema } from "./signup";

// The owner role cannot be given by invitation
export const INVITABLE_ROLES = ["admin", "developer", "readonly"] as const;

export const inviteSchema = z.object({
  email: signupSchema.shape.email,
  role: z.enum(INVITABLE_ROLES),
});

export const acceptInviteSchema = z.object({
  token: z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/, "This invitation link is not valid"),
  name: signupSchema.shape.name,
  password: signupSchema.shape.password,
});

export type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;
