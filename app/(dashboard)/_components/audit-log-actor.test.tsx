import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { AuditLogActor } from "./audit-log-actor";

const actor = {
  actorId: 7,
  actorName: "Alice",
  actorEmail: "alice@example.com",
};

const deletedActor = { actorId: 7, actorName: null, actorEmail: null };

describe("AuditLogActor", () => {
  it("shows the actor's name and email", () => {
    render(<AuditLogActor log={actor} />);

    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
  });

  it("falls back to the id when the user no longer exists", () => {
    const { container } = render(<AuditLogActor log={deletedActor} />);

    expect(container).toHaveTextContent(/^user #7$/);
  });

  describe("accessibility", () => {
    it("has no axe violations for an existing user", async () => {
      const { container } = render(<AuditLogActor log={actor} />);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations for a deleted user", async () => {
      const { container } = render(<AuditLogActor log={deletedActor} />);

      await expectNoA11yViolations(container);
    });
  });
});
