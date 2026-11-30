import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { ApiKeyStatusBadge } from "./api-key-status-badge";

const revokedAt = new Date(2026, 1, 3, 9, 0);

describe("ApiKeyStatusBadge", () => {
  it("shows Active when the key is not revoked", () => {
    render(<ApiKeyStatusBadge revokedAt={null} />);

    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.queryByText(/Revoked/)).not.toBeInTheDocument();
  });

  it("shows Revoked with the revocation date", () => {
    render(<ApiKeyStatusBadge revokedAt={revokedAt} />);

    expect(screen.getByText(/Revoked/)).toHaveTextContent("Revoked 03.02.2026");
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("marks the revocation date up as <time>", () => {
      render(<ApiKeyStatusBadge revokedAt={revokedAt} />);

      expect(screen.getByText("03.02.2026")).toHaveAttribute(
        "datetime",
        revokedAt.toISOString(),
      );
    });

    it("has no axe violations when active", async () => {
      const { container } = render(<ApiKeyStatusBadge revokedAt={null} />);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when revoked", async () => {
      const { container } = render(
        <ApiKeyStatusBadge revokedAt={revokedAt} />,
      );

      await expectNoA11yViolations(container);
    });
  });
});
