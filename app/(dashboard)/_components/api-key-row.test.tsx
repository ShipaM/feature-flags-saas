import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { expectNoA11yViolations } from "@/tests/axe";
import type { ApiKey, KeyAction } from "../_types";
import { ApiKeyRow } from "./api-key-row";

const activeKey: ApiKey = {
  id: 7,
  projectId: 1,
  name: "Backend",
  environment: "prod",
  type: "server",
  keyPrefix: "ff_prod_ab12",
  createdAt: new Date(2026, 0, 5, 14, 30),
  revokedAt: null,
};

const revokedKey: ApiKey = {
  ...activeKey,
  revokedAt: new Date(2026, 1, 3, 9, 0),
};

const action = (): KeyAction => ({ run: vi.fn(), isPending: false });

// A <tr> is only valid inside a table
const renderRow = (apiKey: ApiKey) =>
  render(
    <Table>
      <TableBody>
        <ApiKeyRow apiKey={apiKey} rotate={action()} revoke={action()} />
      </TableBody>
    </Table>,
  );

describe("ApiKeyRow", () => {
  it("shows the name, environment, creation date and status", () => {
    renderRow(activeKey);

    const row = screen.getByRole("row");

    expect(row).toHaveTextContent("Backend");
    expect(row).toHaveTextContent("prod");
    expect(row).toHaveTextContent("05.01.2026 14:30");
    expect(row).toHaveTextContent("Active");
  });

  it("shows only the key prefix, never the full key", () => {
    renderRow(activeKey);

    expect(screen.getByText(/ff_prod_ab12/).tagName).toBe("CODE");
  });

  it("offers rotate and revoke for an active key", () => {
    renderRow(activeKey);

    expect(
      screen.getByRole("button", { name: "Rotate key Backend" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Revoke key Backend" }),
    ).toBeInTheDocument();
  });

  it("offers no actions for a revoked key", () => {
    renderRow(revokedKey);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByRole("row")).toHaveTextContent("Revoked 03.02.2026");
  });

  describe("accessibility", () => {
    it("uses the key name as the row header", () => {
      renderRow(activeKey);

      expect(screen.getByRole("rowheader", { name: "Backend" })).toBeInTheDocument();
    });

    it("hides the mask dots and tells screen readers the key is truncated", () => {
      renderRow(activeKey);

      expect(screen.getByText("••••••••")).toHaveAttribute(
        "aria-hidden",
        "true",
      );
      expect(screen.getByText(", rest of the key hidden")).toHaveClass(
        "sr-only",
      );
    });

    it("has no axe violations for an active key", async () => {
      const { container } = renderRow(activeKey);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations for a revoked key", async () => {
      const { container } = renderRow(revokedKey);

      await expectNoA11yViolations(container);
    });
  });
});
