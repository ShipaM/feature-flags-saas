import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { expectNoA11yViolations } from "@/tests/axe";
import type { AuditLog } from "../_types";
import { AuditLogRow } from "./audit-log-row";

const log: AuditLog = {
  id: 1,
  organizationId: 1,
  actorId: 7,
  actorName: "Alice",
  actorEmail: "alice@example.com",
  action: "flag.toggle",
  entity: "flag",
  before: { enabled: false },
  after: { enabled: true },
  timestamp: new Date(2026, 0, 5, 14, 30, 15),
};

// A <tr> is only valid inside a table
const renderRow = () =>
  render(
    <Table>
      <TableBody>
        <AuditLogRow log={log} />
      </TableBody>
    </Table>,
  );

describe("AuditLogRow", () => {
  it("shows time, actor, action, entity and changes in order", () => {
    renderRow();

    const cells = screen.getAllByRole("cell");

    expect(cells).toHaveLength(5);
    expect(cells[0]).toHaveTextContent("05.01.2026 14:30:15");
    expect(cells[1]).toHaveTextContent("Alice");
    expect(cells[2]).toHaveTextContent("flag.toggle");
    expect(cells[3]).toHaveTextContent("flag");
    expect(cells[4]).toHaveTextContent("Changes");
  });

  describe("accessibility", () => {
    it("exposes the time as a machine-readable value", () => {
      renderRow();

      expect(screen.getByText("05.01.2026 14:30:15")).toHaveAttribute(
        "datetime",
        log.timestamp.toISOString(),
      );
    });

    it("has no axe violations", async () => {
      const { container } = renderRow();

      await expectNoA11yViolations(container);
    });
  });
});
