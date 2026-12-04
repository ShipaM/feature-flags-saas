import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateApiKey } from "@/lib/apiKey";
import { authenticateApiKey } from "@/server/auth/apiKey";
import { getStaleApiKey, setCachedApiKey } from "@/server/cache/apiKeys";
import { redis } from "@/server/cache/redis";

beforeAll(async () => {
  while (redis.status !== "ready") await new Promise((r) => setTimeout(r, 20));
  await redis.flushdb(); // tests use a separate Redis DB
});

afterAll(async () => {
  await redis.quit();
});

describe("leftover copy of an invalid API key", () => {
  it("is dropped as soon as the database rejects the key", async () => {
    const { plaintext, hashedKey } = generateApiKey("prod"); // not in the database
    await setCachedApiKey(hashedKey, {
      keyId: 1,
      projectId: 1,
      environment: "prod",
    });
    await redis.del(`apikey:${hashedKey}`); // the 30 s entry expired, the long copy remains

    const request = new Request("http://x", {
      headers: { authorization: `Bearer ${plaintext}` },
    });

    expect(await authenticateApiKey(request)).toBeNull();
    expect(await getStaleApiKey(hashedKey)).toBeNull();
  });
});
