import { describe, expect, it } from "vitest";
import { cacheEnvSchema } from "./cache";

describe("cache settings", () => {
  it("uses 60 seconds and 24 hours by default, also for empty values", () => {
    const defaults = {
      FLAGS_CACHE_TTL_SECONDS: 60,
      FLAGS_STALE_TTL_SECONDS: 86_400,
    };
    expect(cacheEnvSchema.parse({})).toEqual(defaults);
    expect(
      cacheEnvSchema.parse({
        FLAGS_CACHE_TTL_SECONDS: "",
        FLAGS_STALE_TTL_SECONDS: "",
      }),
    ).toEqual(defaults);
  });

  it("reads numbers from environment strings", () => {
    expect(
      cacheEnvSchema.parse({
        FLAGS_CACHE_TTL_SECONDS: "30",
        FLAGS_STALE_TTL_SECONDS: "7200",
      }),
    ).toEqual({ FLAGS_CACHE_TTL_SECONDS: 30, FLAGS_STALE_TTL_SECONDS: 7200 });
  });

  it.each(["0", "-5", "1.5", "abc", "999999999"])("rejects %s", (value) => {
    expect(
      cacheEnvSchema.safeParse({ FLAGS_CACHE_TTL_SECONDS: value }).success,
    ).toBe(false);
    expect(
      cacheEnvSchema.safeParse({ FLAGS_STALE_TTL_SECONDS: value }).success,
    ).toBe(false);
  });
});
