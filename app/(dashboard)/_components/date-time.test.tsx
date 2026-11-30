import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { DateTime } from "./date-time";

const date = new Date(2026, 0, 5, 14, 30, 15);

describe("DateTime", () => {
  it("formats a Date with the given pattern", () => {
    render(<DateTime value={date} format="dd.MM.yyyy HH:mm" />);

    expect(screen.getByText("05.01.2026 14:30")).toBeInTheDocument();
  });

  it("accepts an ISO string", () => {
    render(<DateTime value={date.toISOString()} format="dd.MM.yyyy" />);

    expect(screen.getByText("05.01.2026")).toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("renders a <time> with a machine-readable ISO value", () => {
      render(<DateTime value={date} format="dd.MM.yyyy" />);

      const time = screen.getByText("05.01.2026");

      expect(time.tagName).toBe("TIME");
      expect(time).toHaveAttribute("datetime", date.toISOString());
    });

    it("has no axe violations", async () => {
      const { container } = render(
        <DateTime value={date} format="dd.MM.yyyy" />,
      );

      await expectNoA11yViolations(container);
    });
  });
});
