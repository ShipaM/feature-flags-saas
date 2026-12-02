import { z } from "zod";
import { ENVIRONMENTS } from "@/shared/constants";

export const apiKeyFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name")
    .max(100, "At most 100 characters"),
  environment: z.enum(ENVIRONMENTS),
});

export type ApiKeyFormValues = z.infer<typeof apiKeyFormSchema>;
