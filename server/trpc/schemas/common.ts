import { z } from "zod";

// .meta() only adds documentation (it is copied into the OpenAPI / Swagger docs).
// It does not change validation.
export const id = z
  .number()
  .int()
  .positive()
  .meta({
    description: "Numeric database id (positive integer)",

    examples: [1],
  });

// Input of procedures that only need one row id
export const idInput = z.object({ id });
