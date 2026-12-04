import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";

const signInEmail = vi.fn();

vi.mock("@/server/auth/config", () => ({
  auth: { api: { signInEmail: (...a: unknown[]) => signInEmail(...a) } },
}));

const requestHeaders = new Headers({ "user-agent": "vitest" });

vi.mock("next/headers", () => ({
  headers: async () => requestHeaders,
}));

const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirect(url),
}));

import { loginAction } from "./action";

function form(fields: Record<string, string>) {
  const fd = new FormData();

  for (const [k, v] of Object.entries(fields)) fd.set(k, v);

  return fd;
}

beforeEach(() => {
  signInEmail.mockReset();
  redirect.mockClear();
});

describe("loginAction", () => {
  it.each([
    [{}, ""],
    [{ email: "a@b.co" }, "a@b.co"],
    [{ password: "secret" }, ""],
    [{ email: "   ", password: "secret" }, ""],
  ])(
    "missing fields %j -> validation error, no sign-in",
    async (fields, email) => {
      await expect(loginAction(null, form(fields))).resolves.toEqual({
        error: "Enter email and password",
        email,
      });

      expect(signInEmail).not.toHaveBeenCalled();
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it("normalizes email, signs in with request headers and redirects to /", async () => {
    signInEmail.mockResolvedValue({});

    await expect(
      loginAction(
        null,
        form({ email: "  User@Example.COM ", password: " p w " }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/");

    expect(signInEmail).toHaveBeenCalledWith({
      body: { email: "user@example.com", password: " p w " },
      headers: requestHeaders,
    });
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("UNAUTHORIZED -> invalid credentials message, keeps email", async () => {
    signInEmail.mockRejectedValue(new APIError("UNAUTHORIZED"));

    await expect(
      loginAction(null, form({ email: "User@Example.com", password: "wrong" })),
    ).resolves.toEqual({
      error: "Invalid email or password",
      email: "user@example.com",
    });
    expect(redirect).not.toHaveBeenCalled();
  });

  it("TOO_MANY_REQUESTS -> says to wait", async () => {
    signInEmail.mockRejectedValue(new APIError("TOO_MANY_REQUESTS"));

    await expect(
      loginAction(null, form({ email: "a@b.co", password: "x" })),
    ).resolves.toEqual({
      error: "Too many sign-in attempts. Try again in 15 minutes.",
      email: "a@b.co",
    });
  });

  it.each(["FORBIDDEN", "INTERNAL_SERVER_ERROR"] as const)(
    "other APIError (%s) -> generic message",
    async (status) => {
      signInEmail.mockRejectedValue(new APIError(status));

      await expect(
        loginAction(null, form({ email: "a@b.co", password: "x" })),
      ).resolves.toEqual({
        error: "Something went wrong, please try again",
        email: "a@b.co",
      });
      expect(redirect).not.toHaveBeenCalled();
    },
  );

  it("non-APIError is rethrown as is", async () => {
    const boom = new Error("db down");

    signInEmail.mockRejectedValue(boom);

    await expect(
      loginAction(null, form({ email: "a@b.co", password: "x" })),
    ).rejects.toBe(boom);

    expect(redirect).not.toHaveBeenCalled();
  });
});
