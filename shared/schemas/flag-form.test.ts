import { describe, expect, it } from "vitest";
import { flagFormSchema } from "./flag-form";

const valid = {
  key: "new_checkout",
  description: "",
  environment: "dev",
  rollout: 25,
  enabled: true,
};

const errorOf = (input: unknown) =>
  flagFormSchema.safeParse(input).error?.issues[0]?.message;

const isValid = (patch: Record<string, unknown>) =>
  flagFormSchema.safeParse({ ...valid, ...patch }).success;

describe("flagFormSchema", () => {
  it("accepts a valid flag", () => {
    expect(flagFormSchema.parse(valid)).toEqual(valid);
  });

  describe("key", () => {
    it("is required", () => {
      expect(errorOf({ ...valid, key: "" })).toBe("Enter a key");
    });

    it.each(["dark-mode", "new_checkout", "v2", "a", "0-_"])(
      "accepts %j",
      (key) => {
        expect(isValid({ key })).toBe(true);
      },
    );

    it.each(["Dark-Mode", "new checkout", "new.checkout", "flag!", " key", "ключ"])(
      "rejects %j",
      (key) => {
        expect(errorOf({ ...valid, key })).toBe(
          "Only lowercase letters, digits, hyphens and underscores",
        );
      },
    );

    it("allows up to 255 characters", () => {
      expect(isValid({ key: "x".repeat(255) })).toBe(true);
      expect(errorOf({ ...valid, key: "x".repeat(256) })).toBe(
        "At most 255 characters",
      );
    });
  });

  describe("description", () => {
    it("may be empty", () => {
      expect(isValid({ description: "" })).toBe(true);
    });

    it("allows up to 1000 characters", () => {
      expect(isValid({ description: "x".repeat(1000) })).toBe(true);
      expect(errorOf({ ...valid, description: "x".repeat(1001) })).toBe(
        "At most 1000 characters",
      );
    });

    it("is required", () => {
      expect(isValid({ description: undefined })).toBe(false);
    });
  });

  describe("environment", () => {
    it.each(["dev", "staging", "prod"])("accepts %s", (environment) => {
      expect(isValid({ environment })).toBe(true);
    });

    it("rejects an unknown environment", () => {
      expect(isValid({ environment: "qa" })).toBe(false);
    });
  });

  describe("rollout", () => {
    it.each([0, 1, 50, 99, 100])("accepts %d", (rollout) => {
      expect(isValid({ rollout })).toBe(true);
    });

    it.each([-1, 101, 12.5, Number.NaN, "50"])("rejects %j", (rollout) => {
      expect(isValid({ rollout })).toBe(false);
    });
  });

  describe("enabled", () => {
    it.each([true, false])("accepts %s", (enabled) => {
      expect(isValid({ enabled })).toBe(true);
    });

    it("rejects a non-boolean", () => {
      expect(isValid({ enabled: "true" })).toBe(false);
    });
  });
});
