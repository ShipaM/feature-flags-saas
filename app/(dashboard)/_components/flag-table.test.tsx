import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { expectNoA11yViolations } from "@/tests/axe";
import type { Flag } from "../_types";
import { FlagTable } from "./flag-table";

// Rows read mutations from tRPC; the table only lays them out
vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useFlagMutations: () => {
    const idle = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
    return { setEnabled: idle, setRollout: idle, remove: idle };
  },
}));
// The copy dialog talks to tRPC; it has its own tests
vi.mock("./flag-copy-dialog", () => ({ FlagCopyDialog: () => null }));

const flag = (id: number, key: string): Flag => ({
  id,
  projectId: 1,
  key,
  description: null,
  enabled: false,
  rollout: 0,
  environment: "dev",
  createdAt: new Date(2026, 0, 5),
  updatedAt: new Date(2026, 0, 5),
});

const renderTable = (flags: Flag[] | undefined, canEdit = true) =>
  render(
    <TooltipProvider>
      <FlagTable
        flags={flags}
        environment="dev"
        canEdit={canEdit}
        skeletonRows={3}
      />
    </TooltipProvider>,
  );

describe("FlagTable", () => {
  it("shows as many skeleton rows as requested while loading", () => {
    renderTable(undefined);

    // header row + 3 skeleton rows
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(4);
  });

  it("shows an empty state naming the environment", () => {
    renderTable([]);

    expect(screen.getByText("No flags in dev")).toBeInTheDocument();
  });

  it("renders one row per flag", () => {
    renderTable([flag(1, "beta"), flag(2, "checkout")]);

    expect(screen.getAllByRole("row")).toHaveLength(3);
  });

  it("adds the actions column only for editors", () => {
    const { unmount } = renderTable([flag(1, "beta")]);

    expect(screen.getAllByRole("columnheader")).toHaveLength(6);

    unmount();
    renderTable([flag(1, "beta")], false);

    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
  });

  describe("accessibility", () => {
    it("is named by its caption", () => {
      renderTable([]);

      expect(
        screen.getByRole("table", { name: "Flags in dev" }),
      ).toBeInTheDocument();
    });

    it("names every column, including actions", () => {
      renderTable([]);

      expect(
        screen.getAllByRole("columnheader").map((th) => th.textContent),
      ).toEqual(["Key", "Description", "Enabled", "Rollout", "Environment", "Actions"]);
    });

    it("uses the flag key as the row header", () => {
      renderTable([flag(1, "beta")]);

      expect(screen.getByRole("rowheader", { name: "beta" })).toBeInTheDocument();
    });

    it("announces loading and clears the message once loaded", () => {
      const { rerender } = renderTable(undefined);

      const status = screen.getAllByRole("status")[0];

      expect(status).toHaveTextContent("Loading flags…");
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

      rerender(
        <TooltipProvider>
          <FlagTable flags={[flag(1, "beta")]} environment="dev" canEdit skeletonRows={3} />
        </TooltipProvider>,
      );

      expect(status).toBeEmptyDOMElement();
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    });

    it("has no axe violations while loading", async () => {
      const { container } = renderTable(undefined);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when empty", async () => {
      const { container } = renderTable([]);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with flags for an editor", async () => {
      const { container } = renderTable([flag(1, "beta"), flag(2, "checkout")]);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with flags for a read-only user", async () => {
      const { container } = renderTable([flag(1, "beta")], false);

      await expectNoA11yViolations(container);
    });
  });
});
