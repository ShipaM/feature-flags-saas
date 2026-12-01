import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { ConfirmButton, type ConfirmButtonProps } from "./confirm-button";

const renderButton = (props: Partial<ConfirmButtonProps> = {}) => {
  const onConfirm = vi.fn();

  const utils = render(
    <ConfirmButton
      label="Remove"
      title="Remove member?"
      text="They will lose access."
      onConfirm={onConfirm}
      {...props}
    />,
  );

  return { ...utils, onConfirm };
};

describe("ConfirmButton", () => {
  it("asks for confirmation before running the action", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderButton();

    await user.click(screen.getByRole("button", { name: "Remove" }));

    const dialog = screen.getByRole("alertdialog", { name: "Remove member?" });

    expect(dialog).toHaveTextContent("They will lose access.");
    expect(onConfirm).not.toHaveBeenCalled();

    await user.click(within(dialog).getByRole("button", { name: "Remove" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("does nothing when cancelled", async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderButton();

    await user.click(screen.getByRole("button", { name: "Remove" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("cannot be opened while disabled", () => {
    renderButton({ disabled: true });

    expect(screen.getByRole("button", { name: "Remove" })).toBeDisabled();
  });

  describe("accessibility", () => {
    it("uses ariaLabel as the trigger name when given", () => {
      renderButton({ ariaLabel: "Remove alice@example.com" });

      expect(
        screen.getByRole("button", { name: "Remove alice@example.com" }),
      ).toBeInTheDocument();
    });

    it("closes on Escape and returns focus to the trigger", async () => {
      const user = userEvent.setup();
      renderButton();

      const trigger = screen.getByRole("button", { name: "Remove" });

      await user.click(trigger);
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    it("focuses Cancel first, so Enter never confirms by accident", async () => {
      const user = userEvent.setup();
      renderButton();

      await user.click(screen.getByRole("button", { name: "Remove" }));

      expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
    });

    it("has no axe violations when closed", async () => {
      const { container } = renderButton();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when open", async () => {
      const user = userEvent.setup();
      renderButton();

      await user.click(screen.getByRole("button", { name: "Remove" }));

      await expectNoA11yViolations(document.body);
    });
  });
});
