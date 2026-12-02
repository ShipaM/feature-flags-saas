import { describe, expect, it } from "vitest";
import { signupSchema } from "./signup";

const valid = {
  organizationName: "Acme",
  name: "Alex",
  email: "alex@acme.com",
  password: "correct-horse-battery",
};

const errorOf = (input: unknown) =>
  signupSchema.safeParse(input).error?.issues[0]?.message;

describe("signupSchema", () => {
  it("accepts a valid sign-up", () => {
    expect(signupSchema.parse(valid)).toEqual(valid);
  });

  describe.each([
    ["organizationName", "Enter an organization name"],
    ["name", "Enter your name"],
  ] as const)("%s", (field, emptyMessage) => {
    it("is trimmed", () => {
      expect(signupSchema.parse({ ...valid, [field]: "  Acme  " })[field]).toBe(
        "Acme",
      );
    });

    it("is required", () => {
      expect(errorOf({ ...valid, [field]: "" })).toBe(emptyMessage);
    });

    it("treats whitespace only as empty", () => {
      expect(errorOf({ ...valid, [field]: "   " })).toBe(emptyMessage);
    });

    it("allows up to 255 characters", () => {
      expect(
        signupSchema.safeParse({ ...valid, [field]: "x".repeat(255) }).success,
      ).toBe(true);
      expect(errorOf({ ...valid, [field]: "x".repeat(256) })).toBe(
        "At most 255 characters",
      );
    });
  });

  describe("email", () => {
    it("is trimmed and lowercased", () => {
      expect(
        signupSchema.parse({ ...valid, email: "  Alex@ACME.com  " }).email,
      ).toBe("alex@acme.com");
    });

    it.each(["", "alex", "alex@", "@acme.com", "alex acme@acme.com"])(
      "rejects %j",
      (email) => {
        expect(errorOf({ ...valid, email })).toBe("Enter a valid email");
      },
    );

    it("allows up to 255 characters", () => {
      const domain = "@acme.com";
      const fits = "a".repeat(255 - domain.length) + domain;
      expect(signupSchema.safeParse({ ...valid, email: fits }).success).toBe(
        true,
      );
      expect(errorOf({ ...valid, email: "a" + fits })).toBe(
        "At most 255 characters",
      );
    });
  });

  describe("password", () => {
    it("needs at least 12 characters", () => {
      expect(
        signupSchema.safeParse({ ...valid, password: "x".repeat(12) }).success,
      ).toBe(true);
      expect(errorOf({ ...valid, password: "x".repeat(11) })).toBe(
        "At least 12 characters",
      );
    });

    it("allows up to 128 characters", () => {
      expect(
        signupSchema.safeParse({ ...valid, password: "x".repeat(128) }).success,
      ).toBe(true);
      expect(errorOf({ ...valid, password: "x".repeat(129) })).toBe(
        "At most 128 characters",
      );
    });

    it("is not trimmed", () => {
      const password = "  spaces-count  ";
      expect(signupSchema.parse({ ...valid, password }).password).toBe(password);
    });
  });

  it("rejects missing fields", () => {
    expect(signupSchema.safeParse({}).success).toBe(false);
  });
});
