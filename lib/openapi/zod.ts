import { z } from "zod";
import type { JsonSchema } from "./types";

// Converts a Zod schema (the SAME one the server validates with) into JSON Schema 2020-12,
// the dialect OpenAPI 3.1 uses. So the docs can never drift from the real validation rules.
//  - io: "input"  -> describe what the client SENDS (fields with .default() become optional)
//  - unrepresentable: "any" -> things JSON Schema cannot express (refine, transform) are skipped
export function zodToJsonSchema(schema: z.ZodType): JsonSchema {
  const json = z.toJSONSchema(schema, {
    io: "input",
    target: "draft-2020-12",
    unrepresentable: "any",
  }) as JsonSchema;

  delete json.$schema; // the dialect is declared once, in jsonSchemaDialect

  return json;
}
