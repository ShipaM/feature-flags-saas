// Fails when a tRPC procedure is added, renamed or removed without updating the API docs
// (lib/openapi/paths/trpc.ts). Lives here, not in lib/, because importing the router needs env.
import { describe, expect, it } from "vitest";
import { procedures } from "@/lib/openapi/paths/trpc";
import { appRouter } from "./router";

describe("OpenAPI docs cover the tRPC router", () => {
  const real = Object.entries(appRouter._def.procedures)
    .map(
      ([path, proc]) =>
        `${path}:${(proc as { _def: { type: string } })._def.type}`,
    )
    .sort();

  const documented = procedures.map((p) => `${p.path}:${p.type}`).sort();

  it("documents every procedure with the right type (query / mutation)", () => {
    expect(documented).toEqual(real);
  });
});
