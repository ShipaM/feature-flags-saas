import { APIError } from "better-auth/api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  SIGNUP_LIMIT,
  SIGNUP_WINDOW_SECONDS,
} from "@/server/constants/rateLimit";

const signInEmail = vi.fn();
const createOrganizationWithOwner = vi.fn();
const checkRateLimit = vi.fn();

vi.mock("@/server/auth/config", () => ({
  auth: { api: { signInEmail: (...a: unknown[]) => signInEmail(...a) } },
}));

vi.mock("@/server/auth/signup", () => ({
  createOrganizationWithOwner: (...a: unknown[]) =>
    createOrganizationWithOwner(...a),
}));

vi.mock("@/server/cache/rateLimit", () => ({
  checkRateLimit: (...a: unknown[]) => checkRateLimit(...a),
}));

let requestHeaders = new Headers();

vi.mock("next/headers", () => ({
  headers: async () => requestHeaders,
}));

const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => redirect(url),
}));

import { signupAction } from "./action";

const valid = {
  organizationName: "Acme",
  name: "Jane",
  email: "jane@acme.io",
  password: "correct-horse-battery",
};

const echoed = {
  organizationName: valid.organizationName,
  name: valid.name,
  email: valid.email,
};

function form(fields: Record<string, string>) {
  const fd = new FormData();

  for (const [k, v] of Object.entries(fields)) fd.set(k, v);

  return fd;
}

beforeEach(() => {
  signInEmail.mockReset();
  createOrganizationWithOwner.mockReset();
  checkRateLimit.mockReset().mockResolvedValue({ allowed: true });
  redirect.mockClear();
  requestHeaders = new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" });
});

describe("signupAction", () => {
  it.each([
    [{ organizationName: "  " }, "Enter an organization name"],
    [{ name: "" }, "Enter your name"],
    [{ email: "not-an-email" }, "Enter a valid email"],
    [{ password: "short" }, "At least 12 characters"],
  ])(
    "invalid %j -> first schema message, nothing else runs",
    async (override, error) => {
      const fields = { ...valid, ...override };

      const state = await signupAction(null, form(fields));

      expect(state).toEqual({
        error,
        values: {
          organizationName: fields.organizationName,
          name: fields.name,
          email: fields.email,
        },
      });
      expect(checkRateLimit).not.toHaveBeenCalled();
      expect(createOrganizationWithOwner).not.toHaveBeenCalled();
    },
  );

  it("never echoes the password back", async () => {
    const state = await signupAction(
      null,
      form({ ...valid, organizationName: "" }),
    );

    expect(JSON.stringify(state)).not.toContain(valid.password);
  });

  it("happy path: rate-limits by first forwarded IP, creates org, signs in, redirects to /projects", async () => {
    signInEmail.mockResolvedValue({});

    await expect(
      signupAction(
        null,
        form({ ...valid, email: "  Jane@ACME.io ", name: " Jane " }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/projects");

    expect(checkRateLimit).toHaveBeenCalledWith(
      "signup:1.2.3.4",
      SIGNUP_LIMIT,
      SIGNUP_WINDOW_SECONDS,
    );
    expect(createOrganizationWithOwner).toHaveBeenCalledWith(valid);
    expect(signInEmail).toHaveBeenCalledWith({
      body: { email: valid.email, password: valid.password },
      headers: requestHeaders,
    });
    expect(redirect).toHaveBeenCalledWith("/projects");
  });

  it("no x-forwarded-for -> rate-limit key falls back to 'unknown'", async () => {
    requestHeaders = new Headers();
    signInEmail.mockResolvedValue({});

    await expect(signupAction(null, form(valid))).rejects.toThrow(
      "NEXT_REDIRECT:/projects",
    );

    expect(checkRateLimit).toHaveBeenCalledWith(
      "signup:unknown",
      SIGNUP_LIMIT,
      SIGNUP_WINDOW_SECONDS,
    );
  });

  it("rate limited -> error, no account created", async () => {
    checkRateLimit.mockResolvedValue({ allowed: false });

    await expect(signupAction(null, form(valid))).resolves.toEqual({
      error: "Too many sign-ups from this address. Try later.",
      values: echoed,
    });

    expect(createOrganizationWithOwner).not.toHaveBeenCalled();
    expect(signInEmail).not.toHaveBeenCalled();
  });

  it.each([
    ["direct", { code: "23505" }],
    [
      "wrapped in cause",
      Object.assign(new Error("q"), { cause: { code: "23505" } }),
    ],
  ])("unique violation (%s) -> email already registered", async (_, err) => {
    createOrganizationWithOwner.mockRejectedValue(err);

    await expect(signupAction(null, form(valid))).resolves.toEqual({
      error: "This email is already registered",
      values: echoed,
    });

    expect(signInEmail).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("other DB error is rethrown as is", async () => {
    const boom = new Error("db down");

    createOrganizationWithOwner.mockRejectedValue(boom);

    await expect(signupAction(null, form(valid))).rejects.toBe(boom);

    expect(signInEmail).not.toHaveBeenCalled();
  });

  it("sign-in APIError after account creation -> redirect to /login", async () => {
    signInEmail.mockRejectedValue(new APIError("INTERNAL_SERVER_ERROR"));

    await expect(signupAction(null, form(valid))).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );

    expect(createOrganizationWithOwner).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith("/login");
    expect(redirect).not.toHaveBeenCalledWith("/projects");
  });

  it("sign-in non-APIError is rethrown as is", async () => {
    const boom = new Error("network");

    signInEmail.mockRejectedValue(boom);

    await expect(signupAction(null, form(valid))).rejects.toBe(boom);

    expect(redirect).not.toHaveBeenCalled();
  });
});
