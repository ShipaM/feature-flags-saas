import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { useMembers, useUpdateMemberRole } from "../_hooks";
import type { Member } from "../_types";
import { MembersTable } from "./members-table";

vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useMembers: vi.fn(),
  useUpdateMemberRole: vi.fn(),
}));

const member = (id: number, email: string, role: Member["role"]): Member => ({
  id,
  email,
  name: `User ${id}`,
  role,
  createdAt: new Date(2026, 0, 5),
});

type State = ReturnType<typeof useMembers>;

const state = (overrides: Partial<State> = {}): State => ({
  members: [
    member(1, "owner@acme.co", "owner"),
    member(2, "dev@acme.co", "developer"),
  ],
  meId: 1,
  isOwner: true,
  isError: false,
  ...overrides,
});

const renderTable = (overrides?: Partial<State>) => {
  vi.mocked(useMembers).mockReturnValue(state(overrides));
  return render(<MembersTable />);
};

beforeEach(() => {
  vi.mocked(useUpdateMemberRole).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useUpdateMemberRole>);
});

describe("MembersTable", () => {
  it("shows skeleton rows while loading", () => {
    renderTable({ members: undefined });

    // header row + 5 skeleton rows
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(6);
  });

  it("shows an empty state when there are no members", () => {
    renderTable({ members: [] });

    expect(screen.getByText("No members yet")).toBeInTheDocument();
  });

  it("shows an error instead of an endless skeleton when loading fails", () => {
    renderTable({ members: undefined, isError: true });

    expect(screen.getByText(/Could not load members/)).toBeInTheDocument();
    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    // header row + error row, no skeleton
    expect(screen.getAllByRole("row", { hidden: true })).toHaveLength(2);
  });

  it("lets the owner edit every role except their own", () => {
    renderTable();

    // header row + 2 data rows
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(
      screen.getByRole("rowheader", { name: /owner@acme\.co.*\(you\)/ }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("combobox")).toHaveLength(1);
  });

  it("shows roles as text for admins", () => {
    renderTable({ isOwner: false });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("is named by its caption", () => {
      renderTable();

      expect(
        screen.getByRole("table", { name: "Organization members" }),
      ).toBeInTheDocument();
    });

    it("announces loading and clears the message once loaded", () => {
      const { rerender } = renderTable({ members: undefined });

      const status = screen.getByRole("status");

      expect(status).toHaveTextContent("Loading members…");
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");

      vi.mocked(useMembers).mockReturnValue(state());
      rerender(<MembersTable />);

      // the same live region stays mounted, only its text changes
      expect(screen.getByRole("status")).toBe(status);
      expect(status).toBeEmptyDOMElement();
      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "false");
    });

    it("has no axe violations while loading", async () => {
      const { container } = renderTable({ members: undefined });

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with members", async () => {
      const { container } = renderTable();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations on error", async () => {
      const { container } = renderTable({ members: undefined, isError: true });

      await expectNoA11yViolations(container);
    });
  });
});
