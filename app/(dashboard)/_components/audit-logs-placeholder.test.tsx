import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { AUDIT_LOG_PER_PAGE } from "../_constants";
import { AuditLogsPlaceholder } from "./audit-logs-placeholder";

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams.current,
}));

beforeEach(() => {
  searchParams.current = new URLSearchParams();
});

const rows = () => screen.getAllByRole("row", { hidden: true });

describe("AuditLogsPlaceholder", () => {
  it("shows the default page size of five-column rows", () => {
    render(<AuditLogsPlaceholder />);

    expect(rows()).toHaveLength(AUDIT_LOG_PER_PAGE.fallback);
    expect(rows()[0].children).toHaveLength(5);
  });

  it("matches ?perPage so the layout does not jump", () => {
    searchParams.current = new URLSearchParams("perPage=3");
    render(<AuditLogsPlaceholder />);

    expect(rows()).toHaveLength(3);
  });

  describe("accessibility", () => {
    it("marks the table busy", () => {
      render(<AuditLogsPlaceholder />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<AuditLogsPlaceholder />);

      await expectNoA11yViolations(container);
    });
  });
});
