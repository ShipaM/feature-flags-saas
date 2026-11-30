import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { TableFrame } from "./table-frame";

describe("TableFrame", () => {
  it("renders its children", () => {
    render(
      <TableFrame>
        <p>Inside</p>
      </TableFrame>,
    );

    expect(screen.getByText("Inside")).toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("adds no landmark or role of its own", () => {
      const { container } = render(
        <TableFrame>
          <p>Inside</p>
        </TableFrame>,
      );

      expect(container.firstElementChild).not.toHaveAttribute("role");
    });

    it("has no axe violations", async () => {
      const { container } = render(
        <TableFrame>
          <p>Inside</p>
        </TableFrame>,
      );

      await expectNoA11yViolations(container);
    });
  });
});
