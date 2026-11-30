import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { expectNoA11yViolations } from "@/tests/axe";
import { TableEmptyRow } from "./table-empty-row";

const renderRow = () =>
  render(
    <Table>
      <TableBody>
        <TableEmptyRow colSpan={4}>Nothing here</TableEmptyRow>
      </TableBody>
    </Table>,
  );

describe("TableEmptyRow", () => {
  it("renders the message in a single cell spanning all columns", () => {
    renderRow();

    const cells = screen.getAllByRole("cell");

    expect(cells).toHaveLength(1);
    expect(cells[0]).toHaveAttribute("colspan", "4");
    expect(cells[0]).toHaveTextContent("Nothing here");
  });

  describe("accessibility", () => {
    it("announces the message politely as a status", () => {
      renderRow();

      const status = screen.getByRole("status");

      expect(status).toHaveTextContent("Nothing here");
      expect(status).toHaveAttribute("aria-live", "polite");
    });

    it("has no axe violations", async () => {
      const { container } = renderRow();

      await expectNoA11yViolations(container);
    });
  });
});
