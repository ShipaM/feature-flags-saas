import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { ApiKey, KeyAction } from "../_types";
import { ApiKeysTable } from "./api-keys-table";

const key = (id: number, name: string, revoked = false): ApiKey => ({
  id,
  projectId: 1,
  name,
  environment: "dev",
  type: "server",
  keyPrefix: `ff_dev_${id}`,
  createdAt: new Date(2026, 0, 5, 14, 30),
  revokedAt: revoked ? new Date(2026, 1, 3) : null,
});

const action = (): KeyAction => ({ run: vi.fn(), isPending: false });

const renderTable = (keys: ApiKey[] | undefined) =>
  render(<ApiKeysTable keys={keys} rotate={action()} revoke={action()} />);

const COLUMN_HEADERS = ["Name", "Environment", "Key", "Created", "Status", "Actions"];

describe("ApiKeysTable", () => {
  it("shows skeleton rows while loading", () => {
    renderTable(undefined);

    // header row + 5 skeleton rows
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(6);
    expect(screen.queryByText("No API keys yet")).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no keys", () => {
    renderTable([]);

    expect(screen.getByText("No API keys yet")).toBeInTheDocument();
  });

  it("renders one row per key", () => {
    renderTable([key(1, "Backend"), key(2, "Mobile", true)]);

    expect(screen.getByRole("rowheader", { name: "Backend" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Mobile" })).toBeInTheDocument();
    // header row + 2 data rows
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  describe("accessibility", () => {
    it("is named by its caption", () => {
      renderTable([]);

      expect(screen.getByRole("table", { name: "API keys" })).toBeInTheDocument();
    });

    it("has a column header for every column, including actions", () => {
      renderTable([]);

      expect(
        screen.getAllByRole("columnheader").map((th) => th.textContent),
      ).toEqual(COLUMN_HEADERS);
    });

    it("marks the table busy only while loading", () => {
      const { rerender } = renderTable(undefined);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

      rerender(<ApiKeysTable keys={[]} rotate={action()} revoke={action()} />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    });

    it("hides skeleton rows from assistive tech", () => {
      renderTable(undefined);

      // only the header row stays in the accessibility tree
      expect(screen.getAllByRole("row")).toHaveLength(1);
    });

    it("announces loading and clears the message once loaded", () => {
      const { rerender } = renderTable(undefined);

      const status = screen.getByRole("status");

      expect(status).toHaveTextContent("Loading API keys…");

      rerender(
        <ApiKeysTable keys={[key(1, "Backend")]} rotate={action()} revoke={action()} />,
      );

      // the same live region stays mounted, only its text changes
      expect(screen.getByRole("status")).toBe(status);
      expect(status).toBeEmptyDOMElement();
    });

    it("announces the empty state", () => {
      renderTable([]);

      const messages = screen.getAllByRole("status").map((s) => s.textContent);

      expect(messages).toContain("No API keys yet");
    });

    it("has no axe violations while loading", async () => {
      const { container } = renderTable(undefined);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when empty", async () => {
      const { container } = renderTable([]);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with keys", async () => {
      const { container } = renderTable([
        key(1, "Backend"),
        key(2, "Mobile", true),
      ]);

      await expectNoA11yViolations(container);
    });
  });
});
