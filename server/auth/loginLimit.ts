import { createHash } from "node:crypto";
import { checkRateLimit } from "@/server/cache/rateLimit";
import {
  LOGIN_LIMIT_PER_EMAIL,
  LOGIN_LIMIT_PER_EMAIL_AND_IP,
  LOGIN_LIMIT_PER_IP,
  LOGIN_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";
import { logSecurityEvent } from "@/server/security/log";

// Counts one sign-in attempt. Fails open if Redis is down, like the other limits
export async function isLoginAllowed(
  email: string,
  headers: Headers | undefined,
) {
  // On Vercel this header is set by the platform
  const ip =
    headers?.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  // Redis keys never contain the email itself
  const who = createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex");

  const rules: [string, number][] = [
    [`login:ip:${ip}`, LOGIN_LIMIT_PER_IP],
    [`login:pair:${who}:${ip}`, LOGIN_LIMIT_PER_EMAIL_AND_IP],
    [`login:email:${who}`, LOGIN_LIMIT_PER_EMAIL],
  ];
  // One by one, stopping at the first refusal: a blocked address cannot keep
  // filling the per-email counter and lock the real owner out
  for (const [key, limit] of rules) {
    const result = await checkRateLimit(key, limit, LOGIN_WINDOW_SECONDS);
    if (!result.allowed) {
      logSecurityEvent("login_rate_limited", { ip });
      return false;
    }
  }
  return true;
}
