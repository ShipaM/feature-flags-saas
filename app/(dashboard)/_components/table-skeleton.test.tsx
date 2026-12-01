import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { expectNoA11yViolations } from "@/tests/axe";
import { TablePlaceholder, TableSkeleton } from "./table-skeleton";

const renderSkeleton = (rows?: number) =>
  render(
    <Table>
      <TableBody>
        <TableSkeleton columns={3} rows={rows} />
      </TableBody>
    </Table>,
  );

describe("TableSkeleton", () => {
  it("renders five rows by default", () => {
    renderSkeleton();

    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(5);
  });

  it("renders the requested rows and columns", () => {
    renderSkeleton(2);

    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(2);
    expect(screen.getAllByRole("cell", { hidden: true })).toHaveLength(6);
  });

  describe("accessibility", () => {
    it("hides its rows from assistive tech", () => {
      renderSkeleton();

      expect(screen.queryAllByRole("row")).toHaveLength(0);
    });

    it("has no axe violations", async () => {
      const { container } = renderSkeleton();

      await expectNoA11yViolations(container);
    });
  });
});

describe("TablePlaceholder", () => {
  it("renders a busy table of skeleton rows", () => {
    render(<TablePlaceholder columns={4} rows={3} />);

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(3);
  });

  it("has no axe violations", async () => {
    const { container } = render(<TablePlaceholder columns={4} />);

    await expectNoA11yViolations(container);
  });
});
