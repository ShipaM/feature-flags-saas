// Deterministic rollout: the same user and flag always get the same result.

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

const encoder = new TextEncoder();

/** FNV-1a (32-bit): fast, non-cryptographic. Returns a number from 0 to 2^32 - 1. */
export function fnv1a(input: string): number {
  let hash = FNV_OFFSET_BASIS;

  // Hash the UTF-8 bytes so different languages get the same result.
  for (const byte of encoder.encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, FNV_PRIME);
  }

  return hash >>> 0;
}

/** Get a user's bucket from 0 to 99 for a specific flag. */
export function getBucket(userKey: string, flagKey: string): number {
  // Combine user and flag so each flag gets its own rollout.
  return fnv1a(`${userKey}:${flagKey}`) % 100;
}

export function isEnabledForUser(
  userKey: string,
  flagKey: string,
  rolloutPercentage: number,
): boolean {
  if (Number.isNaN(rolloutPercentage)) return false;
  if (rolloutPercentage <= 0) return false;
  if (rolloutPercentage >= 100) return true;

  return getBucket(userKey, flagKey) < rolloutPercentage;
}
