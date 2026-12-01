import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ProjectFlagsLoading from "./loading";

const getCurrentSession = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

// The real placeholder, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  FlagTablePlaceholder: (
    await import("../../_components/flag-table-placeholder")
  ).FlagTablePlaceholder,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const session = (role: string) => ({
  user: { id: 1, email: "a@b.co", role, organizationId: 1 },
});

const renderLoading = async () => render(await ProjectFlagsLoading());

const columns = () => screen.getAllByRole("row", { hidden: true })[0].children;

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
});

describe("ProjectFlagsLoading", () => {
  it("adds the actions column for editors", async () => {
    await renderLoading();

    expect(columns()).toHaveLength(6);
  });

  it.each(["developer", "readonly"])("has no actions column for %s", async (role) => {
    getCurrentSession.mockResolvedValue(session(role));
    await renderLoading();

    expect(columns()).toHaveLength(5);
  });

  it("has no actions column without a session", async () => {
    getCurrentSession.mockResolvedValue(null);
    await renderLoading();

    expect(columns()).toHaveLength(5);
  });

  describe("accessibility", () => {
    it("marks the main region busy", async () => {
      await renderLoading();

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = await renderLoading();

      await expectNoA11yViolations(container);
    });
  });
});
