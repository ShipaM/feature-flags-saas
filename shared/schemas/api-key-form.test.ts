import { describe, expect, it } from "vitest";
import { ENVIRONMENTS, KEY_TYPES } from "@/shared/constants";
import { apiKeyFormSchema } from "./api-key-form";

const valid = { name: "Backend", environment: "dev", type: "server" };

const errorOf = (input: unknown) =>
  apiKeyFormSchema.safeParse(input).error?.issues[0]?.message;

describe("apiKeyFormSchema", () => {
  it("accepts a valid key", () => {
    expect(apiKeyFormSchema.parse(valid)).toEqual(valid);
  });

  it("trims the name", () => {
    expect(apiKeyFormSchema.parse({ ...valid, name: "  Backend  " }).name).toBe(
      "Backend",
    );
  });

  it("requires a name", () => {
    expect(errorOf({ ...valid, name: "" })).toBe("Enter a name");
  });

  it("treats a whitespace-only name as empty", () => {
    expect(errorOf({ ...valid, name: "   " })).toBe("Enter a name");
  });

  it("allows up to 100 characters", () => {
    expect(
      apiKeyFormSchema.safeParse({ ...valid, name: "x".repeat(100) }).success,
    ).toBe(true);
    expect(errorOf({ ...valid, name: "x".repeat(101) })).toBe(
      "At most 100 characters",
    );
  });

  it.each(ENVIRONMENTS)("accepts the %s environment", (environment) => {
    expect(apiKeyFormSchema.safeParse({ ...valid, environment }).success).toBe(
      true,
    );
  });

  it.each(KEY_TYPES)("accepts the %s key type", (type) => {
    expect(apiKeyFormSchema.safeParse({ ...valid, type }).success).toBe(true);
  });

  it("rejects an unknown environment", () => {
    expect(
      apiKeyFormSchema.safeParse({ ...valid, environment: "qa" }).success,
    ).toBe(false);
  });

  it("rejects an unknown key type", () => {
    expect(apiKeyFormSchema.safeParse({ ...valid, type: "mobile" }).success).toBe(
      false,
    );
  });
});
