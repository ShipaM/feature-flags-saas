import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ProjectsLoading from "./loading";

// The real skeleton, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  CardSkeleton: (await import("../_components/card-skeleton")).CardSkeleton,
}));

describe("ProjectsLoading", () => {
  it("shows the page title and four project card skeletons", () => {
    const { container } = render(<ProjectsLoading />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Projects" }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="card"]')).toHaveLength(4);
  });

  describe("accessibility", () => {
    it("marks the main region busy", () => {
      render(<ProjectsLoading />);

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<ProjectsLoading />);

      await expectNoA11yViolations(container);
    });
  });
});
