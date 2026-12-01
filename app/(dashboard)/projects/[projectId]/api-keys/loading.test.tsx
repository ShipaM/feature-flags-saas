import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ApiKeysLoading from "./loading";

// The real placeholder, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  TablePlaceholder: (await import("../../../_components/table-skeleton"))
    .TablePlaceholder,
}));

describe("ApiKeysLoading", () => {
  it("shows a six-column table placeholder", () => {
    render(<ApiKeysLoading />);

    expect(
      screen.getAllByRole("row", { hidden: true })[0].children,
    ).toHaveLength(6);
  });

  describe("accessibility", () => {
    it("marks the main region busy", () => {
      render(<ApiKeysLoading />);

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<ApiKeysLoading />);

      await expectNoA11yViolations(container);
    });
  });
});
