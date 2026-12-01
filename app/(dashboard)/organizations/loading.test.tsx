import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import OrganizationsLoading from "./loading";

// The real skeleton, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  CardSkeleton: (await import("../_components/card-skeleton")).CardSkeleton,
}));

describe("OrganizationsLoading", () => {
  it("shows the page title", () => {
    render(<OrganizationsLoading />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Organizations" }),
    ).toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("marks the main region busy", () => {
      render(<OrganizationsLoading />);

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<OrganizationsLoading />);

      await expectNoA11yViolations(container);
    });
  });
});
