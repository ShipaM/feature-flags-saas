import { z } from "zod";
import { id } from "./common";
import { environment } from "./flag";

export const listApiKeysInput = z
  .object({ projectId: id.optional() })
  .optional();

export const createApiKeyInput = z.object({
  projectId: id,
  environment,
  name: z.string().trim().min(1).max(100),
});

export const apiKeyIdInput = z.object({ id });
