import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Table, TableBody } from "@/components/ui/table";
import { expectNoA11yViolations } from "@/tests/axe";
import { useUpdateMemberRole } from "../_hooks";
import type { Member } from "../_types";
import { MemberRow } from "./member-row";

vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useUpdateMemberRole: vi.fn(),
}));

const mutate = vi.fn();

// Only the fields the row reads
const mutation = (pending?: {
  id: number;
  role: Member["role"];
}): ReturnType<typeof useUpdateMemberRole> =>
  ({
    mutate,
    isPending: !!pending,
    variables: pending,
  }) as unknown as ReturnType<typeof useUpdateMemberRole>;

const member: Member = {
  id: 2,
  email: "dev@acme.co",
  name: "Dev",
  role: "developer",
  createdAt: new Date(2026, 0, 5),
};

// A <tr> is only valid inside a table
const renderRow = (props: { isMe?: boolean; canEdit?: boolean } = {}) =>
  render(
    <Table>
      <TableBody>
        <MemberRow
          member={member}
          isMe={props.isMe ?? false}
          canEdit={props.canEdit ?? true}
        />
      </TableBody>
    </Table>,
  );

beforeEach(() => {
  mutate.mockReset();
  vi.mocked(useUpdateMemberRole).mockReturnValue(mutation());
});

describe("MemberRow", () => {
  it("shows the email, name, role and join date", () => {
    renderRow();

    const row = screen.getByRole("row");

    expect(row).toHaveTextContent("dev@acme.co");
    expect(row).toHaveTextContent("Dev");
    expect(row).toHaveTextContent("05.01.2026");
    expect(screen.getByRole("combobox")).toHaveValue("developer");
  });

  it("lets the owner change another member's role, owner included", async () => {
    renderRow();

    expect(
      screen.getAllByRole("option").map((o) => o.getAttribute("value")),
    ).toEqual(["owner", "admin", "developer", "readonly"]);

    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Role for dev@acme.co" }),
      "admin",
    );

    expect(mutate).toHaveBeenCalledWith({ id: 2, role: "admin" });
  });

  it("shows the picked role and locks the select while saving", () => {
    vi.mocked(useUpdateMemberRole).mockReturnValue(
      mutation({ id: 2, role: "admin" }),
    );
    renderRow();

    const select = screen.getByRole("combobox");

    expect(select).toHaveValue("admin");
    expect(select).toBeDisabled();
  });

  it("shows the role as text for non-owners", () => {
    renderRow({ canEdit: false });

    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.getByRole("row")).toHaveTextContent("Developer");
  });

  it("marks the current user and does not let them edit their own role", () => {
    renderRow({ isMe: true });

    expect(screen.getByRole("rowheader")).toHaveTextContent(
      "dev@acme.co (you)",
    );
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("has no axe violations when editable", async () => {
      const { container } = renderRow();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when read-only", async () => {
      const { container } = renderRow({ canEdit: false });

      await expectNoA11yViolations(container);
    });
  });
});
