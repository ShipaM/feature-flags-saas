import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import AuditLogLoading from "./loading";

// The real placeholder, without the barrel that also pulls in server-only modules
vi.mock("@/app/(dashboard)/_components", async () => ({
  AuditLogsPlaceholder: (await import("../_components/audit-logs-placeholder"))
    .AuditLogsPlaceholder,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

describe("AuditLogLoading", () => {
  it("shows the page title and a table placeholder", () => {
    render(<AuditLogLoading />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Audit log" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("marks the main region busy", () => {
      render(<AuditLogLoading />);

      expect(screen.getByRole("main")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<AuditLogLoading />);

      await expectNoA11yViolations(container);
    });
  });
});
