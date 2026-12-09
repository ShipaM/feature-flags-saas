import { z } from "zod";
import { environmentEnum } from "@/server/db/schema";
import { id } from "./common";

export const environment = z.enum(environmentEnum.enumValues).meta({
  description:
    "Deployment environment. Every flag and every API key belongs to exactly one",

  examples: ["prod"],
});

export const rollout = z
  .number()
  .int()
  .min(0)
  .max(100)
  .meta({
    description:
      "Percentage of users (0-100) who get the flag when it is enabled. 100 = everyone",

    examples: [25],
  });

export const flagKey = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9_-]+$/)
  .meta({
    description:
      "Flag key used in code (sdk.isEnabled(key)). Lowercase letters, digits, '_' and '-'",

    examples: ["new-checkout"],
  });

export const flagDescription = z
  .string()
  .max(1000)
  .meta({
    description: "Free text for humans: what the flag does",
    examples: ["New one-page checkout"],
  });

export const listFlagsInput = z
  .object({
    projectId: id.optional(),
    environment: environment.optional(),
    page: z
      .number()
      .int()
      .min(1)
      .optional()
      .meta({ description: "Page number, starts at 1 (default 1)" }), // 1-based, default 1
    perPage: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .meta({ description: "Items per page, 1-100 (default 10)" }), // default 10
  })
  .optional();

export const createFlagInput = z.object({
  projectId: id,
  key: flagKey,
  rollout: rollout.default(0),
  environment,
  description: flagDescription.optional(),
  enabled: z.boolean().default(false),
});

export const updateFlagInput = z
  .object({
    id,
    description: flagDescription.nullable().optional(),
    enabled: z.boolean().optional(),
    rollout: rollout.optional(),
  })
  .refine(
    (v) =>
      v.description !== undefined ||
      v.enabled !== undefined ||
      v.rollout !== undefined,
    { message: "At least one field is required" },
  );

export const flagIdInput = z.object({ id });

// The target state, not "flip": a stale UI must not invert what the user picked
export const toggleFlagInput = z.object({ id, enabled: z.boolean() });

// Copy enabled / rollout / description of a flag into another environment
export const copyFlagInput = z.object({ id, targetEnvironment: environment });
