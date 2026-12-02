import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { Flag } from "../_types";
import { FlagActions } from "./flag-actions";

// The edit dialog's form talks to tRPC; it has its own tests
vi.mock("./flag-form", () => ({ FlagForm: () => <form aria-label="Flag form" /> }));
// The copy dialog talks to tRPC; it has its own tests
vi.mock("./flag-copy-dialog", () => ({ FlagCopyDialog: () => null }));

const flag: Flag = {
  id: 3,
  projectId: 1,
  key: "beta",
  description: null,
  enabled: false,
  rollout: 0,
  environment: "prod",
  createdAt: new Date(2026, 0, 5),
  updatedAt: new Date(2026, 0, 5),
};

const renderActions = (deleting = false) => {
  const onDelete = vi.fn();
  const utils = render(
    <FlagActions flag={flag} deleting={deleting} onDelete={onDelete} />,
  );

  return { ...utils, onDelete };
};

const deleteButton = () => screen.getByRole("button", { name: "Delete beta" });

describe("FlagActions", () => {
  it("opens the edit dialog for the flag", async () => {
    const user = userEvent.setup();
    renderActions();

    await user.click(screen.getByRole("button", { name: "Edit beta" }));

    expect(screen.getByRole("dialog", { name: "Edit beta" })).toBeInTheDocument();
  });

  it("deletes after confirmation and names the environment", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderActions();

    await user.click(deleteButton());

    const dialog = screen.getByRole("alertdialog", { name: "Delete flag beta?" });

    expect(dialog).toHaveTextContent("removed from prod");

    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("does nothing when deletion is cancelled", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderActions();

    await user.click(deleteButton());
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onDelete).not.toHaveBeenCalled();
  });

  it("locks the delete button while deleting", () => {
    renderActions(true);

    expect(deleteButton()).toBeDisabled();
  });

  describe("accessibility", () => {
    it("names the icon buttons after the flag", () => {
      renderActions();

      expect(screen.getByRole("button", { name: "Edit beta" })).toBeInTheDocument();
      expect(deleteButton()).toBeInTheDocument();
    });

    it("returns focus to the delete button when the confirmation closes", async () => {
      const user = userEvent.setup();
      renderActions();

      await user.click(deleteButton());
      await user.keyboard("{Escape}");

      expect(deleteButton()).toHaveFocus();
    });

    it("has no axe violations", async () => {
      const { container } = renderActions();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with the confirmation open", async () => {
      const user = userEvent.setup();
      renderActions();

      await user.click(deleteButton());

      await expectNoA11yViolations(document.body);
    });
  });
});
