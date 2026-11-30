import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { ApiKey, KeyAction } from "../_types";
import { ApiKeyActions } from "./api-key-actions";

const apiKey: ApiKey = {
  id: 7,
  projectId: 1,
  name: "Backend",
  environment: "prod",
  type: "server",
  keyPrefix: "ff_prod_ab12",
  createdAt: new Date(2026, 0, 5, 14, 30),
  revokedAt: null,
};

const action = (isPending = false): KeyAction => ({ run: vi.fn(), isPending });

const renderActions = (rotate = action(), revoke = action()) => {
  render(<ApiKeyActions apiKey={apiKey} rotate={rotate} revoke={revoke} />);

  return { rotate, revoke };
};

const rotateButton = () =>
  screen.getByRole("button", { name: "Rotate key Backend" });

const revokeButton = () =>
  screen.getByRole("button", { name: "Revoke key Backend" });

describe("ApiKeyActions", () => {
  it("rotates the key after confirmation", async () => {
    const user = userEvent.setup();

    const { rotate, revoke } = renderActions();

    await user.click(rotateButton());

    const dialog = screen.getByRole("alertdialog", {
      name: 'Rotate "Backend"?',
    });

    await user.click(within(dialog).getByRole("button", { name: "Rotate" }));

    expect(rotate.run).toHaveBeenCalledWith(7);
    expect(revoke.run).not.toHaveBeenCalled();
  });

  it("revokes the key after confirmation", async () => {
    const user = userEvent.setup();

    const { rotate, revoke } = renderActions();

    await user.click(revokeButton());

    const dialog = screen.getByRole("alertdialog", {
      name: 'Revoke "Backend"?',
    });

    await user.click(within(dialog).getByRole("button", { name: "Revoke" }));

    expect(revoke.run).toHaveBeenCalledWith(7);
    expect(rotate.run).not.toHaveBeenCalled();
  });

  it("does nothing when the confirmation is cancelled", async () => {
    const user = userEvent.setup();

    const { revoke } = renderActions();

    await user.click(revokeButton());

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(revoke.run).not.toHaveBeenCalled();

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("disables only the action that is pending", () => {
    renderActions(action(true), action(false));

    expect(rotateButton()).toBeDisabled();
    expect(revokeButton()).toBeEnabled();
  });

  describe("accessibility", () => {
    it("names each button after the key it acts on", () => {
      renderActions();

      expect(rotateButton()).toBeInTheDocument();
      expect(revokeButton()).toBeInTheDocument();
    });

    it("explains the consequence in the confirmation dialog", async () => {
      const user = userEvent.setup();

      renderActions();

      await user.click(revokeButton());

      expect(screen.getByRole("alertdialog")).toHaveAccessibleDescription(
        "Clients using this key will get 401. This cannot be undone.",
      );
    });

    it("can be confirmed with the keyboard", async () => {
      const user = userEvent.setup();

      const { rotate } = renderActions();

      await user.tab();

      expect(rotateButton()).toHaveFocus();

      await user.keyboard("{Enter}");

      const confirm = within(screen.getByRole("alertdialog")).getByRole(
        "button",
        { name: "Rotate" },
      );
      confirm.focus();

      await user.keyboard("{Enter}");

      expect(rotate.run).toHaveBeenCalledWith(7);
    });

    it("closes the confirmation with Escape", async () => {
      const user = userEvent.setup();

      const { revoke } = renderActions();

      await user.click(revokeButton());
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
      expect(revoke.run).not.toHaveBeenCalled();
    });

    it("has no axe violations", async () => {
      renderActions();

      await expectNoA11yViolations(document.body);
    });

    it("has no axe violations with the confirmation open", async () => {
      const user = userEvent.setup();
      renderActions();

      await user.click(rotateButton());

      await expectNoA11yViolations(document.body);
    });
  });
});
