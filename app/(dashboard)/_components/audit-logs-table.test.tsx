import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { AuditLog } from "../_types";
import { AuditLogsTable } from "./audit-logs-table";

const log = (id: number, overrides: Partial<AuditLog> = {}): AuditLog => ({
  id,
  organizationId: 1,
  actorId: 7,
  actorName: "Alice",
  actorEmail: "alice@example.com",
  action: "flag.toggle",
  entity: "flag",
  before: { enabled: false },
  after: { enabled: true },
  timestamp: new Date(2026, 0, 5, 14, 30, 15),
  ...overrides,
});

const COLUMN_HEADERS = ["Time", "Actor", "Action", "Entity", "Changes"];

describe("AuditLogsTable", () => {
  it("shows as many skeleton rows as requested while loading", () => {
    render(<AuditLogsTable rows={undefined} skeletonRows={3} />);

    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(4);
  });

  it("shows an empty state when there are no entries", () => {
    render(<AuditLogsTable rows={[]} skeletonRows={3} />);

    expect(screen.getByText("No entries yet")).toBeInTheDocument();
  });

  it("renders one row per entry", () => {
    render(<AuditLogsTable rows={[log(1), log(2)]} skeletonRows={3} />);

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("shows the actor's name and email", () => {
    render(<AuditLogsTable rows={[log(1)]} skeletonRows={3} />);

    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
  });

  it("falls back to the actor id when the user no longer exists", () => {
    render(
      <AuditLogsTable
        rows={[log(1, { actorName: null, actorEmail: null })]}
        skeletonRows={3}
      />,
    );

    expect(screen.getByText("user #7")).toBeInTheDocument();
  });

  it("lists changed fields", () => {
    render(<AuditLogsTable rows={[log(1)]} skeletonRows={3} />);

    expect(screen.getByRole("listitem")).toHaveTextContent(
      "enabled: false → true",
    );
  });

  it("shows a dash instead of an empty list when only updatedAt changed", () => {
    render(
      <AuditLogsTable
        rows={[
          log(1, {
            before: { enabled: true, updatedAt: "a" },
            after: { enabled: true, updatedAt: "b" },
          }),
        ]}
        skeletonRows={3}
      />,
    );

    expect(screen.queryByText("Changes", { selector: "summary" })).toBeNull();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("dims the stale page while the next one loads", () => {
    const { container } = render(
      <AuditLogsTable rows={[log(1)]} busy skeletonRows={3} />,
    );

    expect(container.querySelector("tbody")).toHaveClass("opacity-60");
  });

  describe("accessibility", () => {
    it("is named by its caption", () => {
      render(<AuditLogsTable rows={[]} skeletonRows={3} />);

      expect(
        screen.getByRole("table", { name: "Audit log" }),
      ).toBeInTheDocument();
    });

    it("has a column header for every column", () => {
      render(<AuditLogsTable rows={[]} skeletonRows={3} />);

      expect(
        screen.getAllByRole("columnheader").map((th) => th.textContent),
      ).toEqual(COLUMN_HEADERS);
    });

    it("marks the table busy while loading or fetching the next page", () => {
      const { rerender } = render(
        <AuditLogsTable rows={undefined} skeletonRows={3} />,
      );

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

      rerender(<AuditLogsTable rows={[log(1)]} busy skeletonRows={3} />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

      rerender(<AuditLogsTable rows={[log(1)]} skeletonRows={3} />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    });

    it("announces loading and clears the message once loaded", () => {
      const { rerender } = render(
        <AuditLogsTable rows={undefined} skeletonRows={3} />,
      );

      const status = screen.getByRole("status");

      expect(status).toHaveTextContent("Loading audit log…");

      rerender(<AuditLogsTable rows={[log(1)]} skeletonRows={3} />);

      expect(screen.getByRole("status")).toBe(status);
      expect(status).toBeEmptyDOMElement();
    });

    it("has no axe violations while loading", async () => {
      const { container } = render(
        <AuditLogsTable rows={undefined} skeletonRows={3} />,
      );

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when empty", async () => {
      const { container } = render(
        <AuditLogsTable rows={[]} skeletonRows={3} />,
      );

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with entries", async () => {
      const { container } = render(
        <AuditLogsTable rows={[log(1), log(2)]} skeletonRows={3} />,
      );

      await expectNoA11yViolations(container);
    });
  });
});
