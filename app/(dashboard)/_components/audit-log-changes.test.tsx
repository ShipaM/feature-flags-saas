import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { AuditLogChanges } from "./audit-log-changes";

describe("AuditLogChanges", () => {
  it("lists every changed field with its old and new value", () => {
    render(
      <AuditLogChanges
        before={{ enabled: false, rollout: 10 }}
        after={{ enabled: true, rollout: 50 }}
      />,
    );

    const items = screen.getAllByRole("listitem", { hidden: true });

    expect(items.map((li) => li.textContent)).toEqual([
      "enabled: false → true",
      "rollout: 10 → 50",
    ]);
  });

  it("shows a dash for a field that did not exist before", () => {
    render(<AuditLogChanges before={null} after={{ key: "beta" }} />);

    expect(screen.getByRole("listitem", { hidden: true })).toHaveTextContent(
      'key: — → "beta"',
    );
  });

  it("ignores updatedAt and unchanged fields", () => {
    render(
      <AuditLogChanges
        before={{ key: "beta", updatedAt: "2026-01-01" }}
        after={{ key: "beta", updatedAt: "2026-01-02" }}
      />,
    );

    expect(screen.queryByRole("group")).not.toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("is collapsed until the summary is clicked", async () => {
    const user = userEvent.setup();

    render(
      <AuditLogChanges before={{ enabled: false }} after={{ enabled: true }} />,
    );

    const details = screen.getByRole("group");

    expect(details).not.toHaveAttribute("open");

    await user.click(screen.getByText("Changes"));

    expect(details).toHaveAttribute("open");
  });

  describe("accessibility", () => {
    it("uses a native disclosure, reachable by keyboard", () => {
      render(
        <AuditLogChanges before={{ enabled: false }} after={{ enabled: true }} />,
      );

      expect(screen.getByText("Changes").tagName).toBe("SUMMARY");
    });

    it("has no axe violations with changes", async () => {
      const { container } = render(
        <AuditLogChanges before={{ enabled: false }} after={{ enabled: true }} />,
      );

      await expectNoA11yViolations(container);
    });

    it("has no axe violations without changes", async () => {
      const { container } = render(<AuditLogChanges before={null} after={null} />);

      await expectNoA11yViolations(container);
    });
  });
});
