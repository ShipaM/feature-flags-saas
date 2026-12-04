import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { auth } from "@/server/auth/config";
import { createOrganizationWithOwner } from "@/server/auth/signup";
import { redis } from "@/server/cache/redis";
import { db } from "@/server/db/client";
import { resetTables } from "@/tests/reset-tables";

const email = "owner@limit.test";
const password = "correct-horse-battery";

const from = (ip: string) => new Headers({ "x-forwarded-for": ip });
const signIn = (who: string, pass: string, ip: string) =>
  auth.api.signInEmail({
    body: { email: who, password: pass },
    headers: from(ip),
  });

beforeAll(async () => {
  while (redis.status !== "ready") await new Promise((r) => setTimeout(r, 20));
  await resetTables(db, "organizations, users, sessions, accounts");
  await createOrganizationWithOwner({
    organizationName: "L",
    name: "O",
    email,
    password,
  });
});

beforeEach(async () => {
  await redis.flushdb(); // tests use a separate Redis DB
});

afterAll(async () => {
  await redis.quit();
});

async function fail(times: number, who: string, ip: string) {
  for (let i = 0; i < times; i++) {
    await expect(signIn(who, "wrong-password-123", ip)).rejects.toMatchObject({
      status: "UNAUTHORIZED",
    });
  }
}

describe("sign-in rate limit", () => {
  it("blocks the 6th attempt for one account, even with the right password", async () => {
    await fail(5, email, "10.0.0.1");
    await expect(signIn(email, password, "10.0.0.1")).rejects.toMatchObject({
      status: "TOO_MANY_REQUESTS",
    });
  });

  it("does not lock the owner out from another address", async () => {
    await fail(5, email, "10.0.0.1");
    for (let i = 0; i < 100; i++)
      await signIn(email, "x".repeat(12), "10.0.0.1").catch(() => {});
    await expect(signIn(email, password, "10.0.0.2")).resolves.toBeDefined();
  });

  it("limits one address that tries many accounts", async () => {
    for (let i = 0; i < 20; i++) await fail(1, `u${i}@limit.test`, "10.0.0.3");
    await expect(signIn(email, password, "10.0.0.3")).rejects.toMatchObject({
      status: "TOO_MANY_REQUESTS",
    });
  });

  it("also covers the public HTTP endpoint and ignores the letter case of the email", async () => {
    await fail(5, email, "10.0.0.4");
    const response = await auth.handler(
      new Request(`${process.env.BETTER_AUTH_URL}/api/auth/sign-in/email`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: process.env.BETTER_AUTH_URL!,
          "x-forwarded-for": "10.0.0.4",
        },
        body: JSON.stringify({ email: email.toUpperCase(), password }),
      }),
    );
    expect(response.status).toBe(429);
  });

  it("keeps the email out of Redis keys", async () => {
    await fail(1, email, "10.0.0.5");
    expect((await redis.keys("*")).join()).not.toContain("owner");
  });
});
