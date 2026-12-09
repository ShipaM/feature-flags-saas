// Minimal OpenAPI 3.1 types: enough for type checking our own document.
// (A full type package is not needed: the document is validated by a test, see openapi.test.ts)

export type JsonSchema = { [key: string]: unknown };

export type Reference = {
  $ref: string;
  summary?: string;
  description?: string;
};

export type Example = {
  summary?: string;
  description?: string;
  value?: unknown;
  externalValue?: string;
};

export type MediaType = {
  schema?: JsonSchema | Reference;
  example?: unknown;
  examples?: Record<string, Example | Reference>;
};

export type Header = {
  description?: string;
  required?: boolean;
  schema: JsonSchema | Reference;
  example?: unknown;
};

export type Parameter = {
  name: string;
  in: "query" | "header" | "path" | "cookie";
  description?: string;
  required?: boolean;
  deprecated?: boolean;
  allowEmptyValue?: boolean;
  style?: string;
  explode?: boolean;
  schema?: JsonSchema | Reference;
  content?: Record<string, MediaType>;
  example?: unknown;
  examples?: Record<string, Example | Reference>;
};

export type RequestBody = {
  description?: string;
  required?: boolean;
  content: Record<string, MediaType>;
};

export type Link = {
  operationId?: string;
  parameters?: Record<string, unknown>;
  requestBody?: unknown;
  description?: string;
};

export type Response = {
  description: string;
  headers?: Record<string, Header | Reference>;
  content?: Record<string, MediaType>;
  links?: Record<string, Link | Reference>;
};

export type SecurityRequirement = Record<string, string[]>;

export type Operation = {
  operationId: string;
  summary: string;
  description?: string;
  tags: string[];
  externalDocs?: { url: string; description?: string };
  parameters?: (Parameter | Reference)[];
  requestBody?: RequestBody | Reference;
  responses: Record<string, Response | Reference>;
  security?: SecurityRequirement[];
  deprecated?: boolean;
  servers?: { url: string; description?: string }[];
  // Vendor extensions ("x-...") are allowed everywhere in OpenAPI
  [extension: `x-${string}`]: unknown;
};

export type PathItem = {
  summary?: string;
  description?: string;
  parameters?: (Parameter | Reference)[];
  get?: Operation;
  post?: Operation;
  options?: Operation;
};

export type Paths = Record<string, PathItem>;
