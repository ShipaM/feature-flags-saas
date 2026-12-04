import { z } from "zod";

// Whole seconds within sane bounds. An unset or empty variable means the default
const seconds = (fallback: number, min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.coerce.number().int().min(min).max(max).default(fallback),
  );

export const cacheEnvSchema = z.object({
  // How long a cached response may live. Safety net in case an invalidation is missed
  FLAGS_CACHE_TTL_SECONDS: seconds(60, 1, 60 * 60),
  // "Last known good" copy, read ONLY when the database is down (spec: "DB failure:
  // reads served from cache"). Default 24 hours, at most 7 days
  FLAGS_STALE_TTL_SECONDS: seconds(60 * 60 * 24, 60, 60 * 60 * 24 * 7),
});

const parsed = cacheEnvSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid cache settings:\n${z.prettifyError(parsed.error)}`);
}

export const FLAGS_CACHE_TTL_SECONDS = parsed.data.FLAGS_CACHE_TTL_SECONDS;
export const STALE_TTL_SECONDS = parsed.data.FLAGS_STALE_TTL_SECONDS;
