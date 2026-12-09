import { validate } from "@scalar/openapi-parser";
import { describe, expect, it } from "vitest";
import { buildOpenApiDocument, PRODUCTION_URL } from "./document";
import { procedures } from "./paths/trpc";

const doc = buildOpenApiDocument("http://localhost:3000");

type Op = {
  operationId: string;
  tags: string[];
  summary: string;
  responses: Record<string, unknown>;
  security?: unknown[];
};

const operations = Object.values(doc.paths).flatMap((item) =>
  Object.entries(item)
    .filter(([method]) => ["get", "post", "options"].includes(method))
    .map(([, op]) => op as Op),
);

describe("OpenAPI document", () => {
  it("is a valid OpenAPI 3.1 document (all $ref resolve)", async () => {
    const { valid, errors } = await validate(JSON.parse(JSON.stringify(doc)));

    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it("has unique operationIds", () => {
    const ids = operations.map((o) => o.operationId);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every operation a known tag, a summary and a 2xx response", () => {
    const tagNames = doc.tags.map((t) => t.name);

    for (const op of operations) {
      expect(op.summary, op.operationId).toBeTruthy();
      expect(tagNames).toEqual(expect.arrayContaining(op.tags));
      expect(Object.keys(op.responses).some((s) => s.startsWith("2"))).toBe(
        true,
      );
    }
  });

  it("documents the endpoint the SDK calls", () => {
    const get = doc.paths["/api/v1/flags"]?.get;

    expect(get?.security).toEqual([{ ApiKeyAuth: [] }]);
    expect(Object.keys(get?.responses ?? {})).toEqual(
      expect.arrayContaining(["200", "304", "401", "429", "503"]),
    );
  });

  it("puts every tRPC procedure under /api/trpc with the right method", () => {
    for (const p of procedures) {
      const item = doc.paths[`/api/trpc/${p.path}`];
      expect(item, p.path).toBeDefined();
      expect(Object.keys(item)).toContain(p.type === "query" ? "get" : "post");
    }
  });

  it("lists the current origin first, then production", () => {
    expect(doc.servers[0].url).toBe("http://localhost:3000");
    expect(doc.servers[1].url).toBe(PRODUCTION_URL);
    expect(buildOpenApiDocument(PRODUCTION_URL).servers[0].url).toBe(
      PRODUCTION_URL,
    );
  });
});
