import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { TooltipProvider } from "@/components/ui/tooltip";
import { expectNoA11yViolations } from "@/tests/axe";
import { useFlagMutations } from "../_hooks";
import type { Flag } from "../_types";
import { FlagRow } from "./flag-row";

vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useFlagMutations: vi.fn(),
}));

// The edit dialog's form talks to tRPC; it has its own tests
vi.mock("./flag-form", () => ({ FlagForm: () => <form aria-label="Flag form" /> }));
// The copy dialog talks to tRPC; it has its own tests
vi.mock("./flag-copy-dialog", () => ({ FlagCopyDialog: () => null }));

type Mutations = ReturnType<typeof useFlagMutations>;

const mutation = (overrides: Record<string, unknown> = {}) => ({
  mutate: vi.fn(),
  mutateAsync: vi.fn().mockResolvedValue(undefined),
  isPending: false,
  variables: undefined,
  ...overrides,
});

let mutations: {
  setEnabled: ReturnType<typeof mutation>;
  setRollout: ReturnType<typeof mutation>;
  remove: ReturnType<typeof mutation>;
};

const flag: Flag = {
  id: 3,
  projectId: 1,
  key: "beta",
  description: "New checkout",
  enabled: false,
  rollout: 25,
  environment: "staging",
  createdAt: new Date(2026, 0, 5),
  updatedAt: new Date(2026, 0, 5),
};

const renderRow = (canEdit = true, value: Flag = flag) => {
  vi.mocked(useFlagMutations).mockReturnValue(mutations as unknown as Mutations);
  return render(
    <TooltipProvider>
      <Table>
        <TableBody>
          <FlagRow flag={value} canEdit={canEdit} />
        </TableBody>
      </Table>
    </TooltipProvider>,
  );
};

beforeEach(() => {
  mutations = {
    setEnabled: mutation(),
    setRollout: mutation(),
    remove: mutation(),
  };
});

describe("FlagRow", () => {
  it("shows the key, description, rollout and environment", () => {
    renderRow();

    const row = screen.getByRole("row");

    expect(row).toHaveTextContent("beta");
    expect(row).toHaveTextContent("New checkout");
    expect(row).toHaveTextContent("25%");
    expect(row).toHaveTextContent("staging");
  });

  it("shows a dash when there is no description", () => {
    renderRow(true, { ...flag, description: null });

    expect(screen.getAllByRole("cell")[0]).toHaveTextContent("—");
  });

  it("toggles the flag", async () => {
    const user = userEvent.setup();
    renderRow();

    await user.click(screen.getByRole("switch", { name: "Toggle beta" }));

    expect(mutations.setEnabled.mutate).toHaveBeenCalledWith({
      id: 3,
      enabled: true,
    });
  });

  it("shows the picked state while the toggle is saving", () => {
    mutations.setEnabled = mutation({
      isPending: true,
      variables: { id: 3, enabled: true },
    });
    renderRow();

    const toggle = screen.getByRole("switch", { name: "Toggle beta" });

    expect(toggle).toBeChecked();
    expect(toggle).toBeDisabled();
  });

  it("commits a new rollout", async () => {
    const user = userEvent.setup();
    renderRow();

    screen.getByRole("slider", { name: "Rollout for beta" }).focus();
    await user.keyboard("{ArrowRight}");

    expect(mutations.setRollout.mutateAsync).toHaveBeenCalledWith({
      id: 3,
      rollout: 26,
    });
  });

  it("deletes the flag after confirmation", async () => {
    const user = userEvent.setup();
    renderRow();

    await user.click(screen.getByRole("button", { name: "Delete beta" }));
    await user.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Delete",
      }),
    );

    expect(mutations.remove.mutate).toHaveBeenCalledWith({ id: 3 });
  });

  it("offers no actions and no editing to read-only users", () => {
    renderRow(false);

    expect(screen.getAllByRole("cell")).toHaveLength(4);
    expect(screen.getByRole("switch")).toBeDisabled();
    expect(screen.getByRole("slider")).toHaveAttribute("data-disabled");
  });

  describe("accessibility", () => {
    it("uses the flag key as the row header", () => {
      renderRow();

      expect(screen.getByRole("rowheader", { name: "beta" })).toBeInTheDocument();
    });

    it("names every control after the flag", () => {
      renderRow();

      expect(screen.getByRole("switch", { name: "Toggle beta" })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: "Rollout for beta" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Edit beta" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Delete beta" })).toBeInTheDocument();
    });

    it("has no axe violations for an editor", async () => {
      const { container } = renderRow();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations for a read-only user", async () => {
      const { container } = renderRow(false);

      await expectNoA11yViolations(container);
    });
  });
});
