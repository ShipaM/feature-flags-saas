import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import SettingsLoading from "./loading";

// The real skeletons, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  CardSkeleton: (await import("../_components/card-skeleton")).CardSkeleton,
  TablePlaceholder: (await import("../_components/table-skeleton"))
    .TablePlaceholder,
}));

describe("SettingsLoading", () => {
  it("shows the page title and a four-column members placeholder", () => {
    render(<SettingsLoading />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("row", { hidden: true })[0].children,
    ).toHaveLength(4);
  });

  describe("accessibility", () => {
    it("marks the main region busy", () => {
      render(<SettingsLoading />);

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<SettingsLoading />);

      await expectNoA11yViolations(container);
    });
  });
});
