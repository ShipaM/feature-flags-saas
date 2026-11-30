import { TRPCError } from "@trpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const byId = vi.fn();

vi.mock("@/lib/trpc/server", () => ({
  caller: { project: { byId: (...a: unknown[]) => byId(...a) } },
}));

import { getProject } from "./get-project";

beforeEach(() => {
  byId.mockReset();
});

describe("getProject", () => {
  it.each(["abc", "0", "-1", "1.5", ""])(
    "invalid id %j -> null without a query",
    async (projectId) => {
      await expect(getProject(projectId)).resolves.toBeNull();

      expect(byId).not.toHaveBeenCalled();
    },
  );

  it("loads the project by its numeric id", async () => {
    const project = { id: 7, name: "Web" };
    byId.mockResolvedValue(project);

    await expect(getProject("7")).resolves.toBe(project);
    expect(byId).toHaveBeenCalledWith({ id: 7 });
  });

  it("NOT_FOUND (missing or another org's project) -> null", async () => {
    byId.mockRejectedValue(new TRPCError({ code: "NOT_FOUND" }));

    await expect(getProject("7")).resolves.toBeNull();
  });

  it.each([
    new TRPCError({ code: "UNAUTHORIZED" }),
    new Error("db down"),
  ])("rethrows any other error (%s)", async (error) => {
    byId.mockRejectedValue(error);

    await expect(getProject("7")).rejects.toBe(error);
  });
});
