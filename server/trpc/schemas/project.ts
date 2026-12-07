import { z } from "zod";

export const createProjectInput = z.object({
  name: z
    .string()
    .min(1)
    .max(255)
    .meta({ description: "Project name", examples: ["Web shop"] }),
});
