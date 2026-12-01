import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { expectNoA11yViolations } from "@/tests/axe";
import { FlagToggle } from "./flag-toggle";

const renderToggle = (
  props: Partial<{ checked: boolean; canEdit: boolean; pending: boolean }> = {},
) => {
  const onChange = vi.fn();
  // The root layout provides TooltipProvider in the app
  const utils = render(
    <TooltipProvider>
      <FlagToggle
        flagKey="beta"
        checked={props.checked ?? false}
        canEdit={props.canEdit ?? true}
        pending={props.pending ?? false}
        onChange={onChange}
      />
    </TooltipProvider>,
  );

  return { ...utils, onChange };
};

const toggle = () => screen.getByRole("switch", { name: "Toggle beta" });

describe("FlagToggle", () => {
  it("reflects the flag state", () => {
    renderToggle({ checked: true });

    expect(toggle()).toBeChecked();
  });

  it("reports the new state when clicked", async () => {
    const user = userEvent.setup();
    const { onChange } = renderToggle();

    await user.click(toggle());

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("is locked while saving", () => {
    renderToggle({ pending: true });

    expect(toggle()).toBeDisabled();
  });

  it("is locked for users who cannot edit", () => {
    renderToggle({ canEdit: false });

    expect(toggle()).toBeDisabled();
  });

  describe("accessibility", () => {
    it("toggles with the keyboard", async () => {
      const user = userEvent.setup();
      const { onChange } = renderToggle();

      await user.tab();

      expect(toggle()).toHaveFocus();

      await user.keyboard(" ");

      expect(onChange).toHaveBeenCalledWith(true);
    });

    it("explains why it is locked on focus for read-only users", async () => {
      const user = userEvent.setup();
      renderToggle({ canEdit: false });

      // The disabled switch cannot take focus, its wrapper can
      await user.tab();

      expect(await screen.findByRole("tooltip")).toHaveTextContent(
        "Only admins and owners can toggle flags",
      );
    });

    it("has no axe violations when editable", async () => {
      const { container } = renderToggle();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when read-only", async () => {
      const { container } = renderToggle({ canEdit: false });

      await expectNoA11yViolations(container);
    });
  });
});
