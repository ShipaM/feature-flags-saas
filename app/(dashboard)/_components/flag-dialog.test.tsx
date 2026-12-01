import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { expectNoA11yViolations } from "@/tests/axe";
import type { EditableFlag } from "../_types";
import { FlagDialog } from "./flag-dialog";

// Stand-in form: shows what it received and lets the test finish it
vi.mock("./flag-form", () => ({
  FlagForm: (p: {
    projectId: number;
    environment: string;
    flag?: EditableFlag;
    onDone: () => void;
  }) => (
    <div>
      <p>
        form for project {p.projectId} in {p.environment}
        {p.flag ? `, editing ${p.flag.key}` : ""}
      </p>
      <button type="button" onClick={p.onDone}>
        Finish
      </button>
    </div>
  ),
}));

const flag: EditableFlag = {
  id: 3,
  key: "beta",
  description: null,
  enabled: false,
  rollout: 0,
  environment: "dev",
};

const renderDialog = (value?: EditableFlag) =>
  render(
    <FlagDialog
      projectId={7}
      environment="staging"
      flag={value}
      trigger={<Button>{value ? "Edit" : "New flag"}</Button>}
    />,
  );

describe("FlagDialog", () => {
  it("is closed until the trigger is clicked", () => {
    renderDialog();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens a create form for the project and environment", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "New flag" }));

    const dialog = screen.getByRole("dialog", { name: "New flag" });

    expect(dialog).toHaveAccessibleDescription("Create a feature flag.");
    expect(dialog).toHaveTextContent("form for project 7 in staging");
  });

  it("opens an edit form for the flag", async () => {
    const user = userEvent.setup();
    renderDialog(flag);

    await user.click(screen.getByRole("button", { name: "Edit" }));

    const dialog = screen.getByRole("dialog", { name: "Edit beta" });

    expect(dialog).toHaveAccessibleDescription(
      "Key and environment cannot be changed.",
    );
    expect(dialog).toHaveTextContent("editing beta");
  });

  it("closes when the form is done", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "New flag" }));
    await user.click(screen.getByRole("button", { name: "Finish" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("closes on Escape and returns focus to the trigger", async () => {
      const user = userEvent.setup();
      renderDialog();

      const trigger = screen.getByRole("button", { name: "New flag" });

      await user.click(trigger);
      await user.keyboard("{Escape}");

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(trigger).toHaveFocus();
    });

    it("has a close button", async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole("button", { name: "New flag" }));

      expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    });

    it("has no axe violations when open", async () => {
      const user = userEvent.setup();
      renderDialog();

      await user.click(screen.getByRole("button", { name: "New flag" }));

      await expectNoA11yViolations(document.body);
    });
  });
});
