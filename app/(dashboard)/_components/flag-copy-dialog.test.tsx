import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { useFlagMutations } from "../_hooks";
import type { Flag } from "../_types";
import { FlagCopyDialog } from "./flag-copy-dialog";

vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useFlagMutations: vi.fn(),
}));

type Mutations = ReturnType<typeof useFlagMutations>;

const copy = { mutate: vi.fn(), isPending: false };

const flag: Flag = {
  id: 3,
  projectId: 1,
  key: "beta",
  description: null,
  enabled: true,
  rollout: 40,
  environment: "staging",
  createdAt: new Date(2026, 0, 5),
  updatedAt: new Date(2026, 0, 5),
};

beforeEach(() => {
  copy.mutate.mockReset();
  copy.isPending = false;
  vi.mocked(useFlagMutations).mockReturnValue({ copy } as unknown as Mutations);
});

const trigger = () =>
  screen.getByRole("button", { name: "Copy beta to another environment" });

const openDialog = async () => {
  const user = userEvent.setup();
  render(<FlagCopyDialog flag={flag} />);
  await user.click(trigger());
  const dialog = screen.getByRole("alertdialog", { name: "Copy flag beta?" });
  return { user, dialog };
};

const target = (dialog: HTMLElement) =>
  within(dialog).getByRole("combobox", { name: "Target environment" });

describe("FlagCopyDialog", () => {
  it("offers every environment except the current one", async () => {
    const { dialog } = await openDialog();

    const options = within(target(dialog))
      .getAllByRole("option")
      .map((o) => (o as HTMLOptionElement).value);

    expect(options).toEqual(["dev", "prod"]);
  });

  it("warns that the target flag will be overwritten", async () => {
    const { user, dialog } = await openDialog();

    await user.selectOptions(target(dialog), "prod");

    expect(dialog).toHaveTextContent(
      "If the flag exists in prod, its state, rollout and description will be overwritten.",
    );
  });

  it("copies into the selected environment on confirmation", async () => {
    const { user, dialog } = await openDialog();

    await user.selectOptions(target(dialog), "prod");
    await user.click(within(dialog).getByRole("button", { name: "Copy" }));

    expect(copy.mutate).toHaveBeenCalledExactlyOnceWith({
      id: 3,
      targetEnvironment: "prod",
    });
  });

  it("does nothing when cancelled", async () => {
    const { user } = await openDialog();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(copy.mutate).not.toHaveBeenCalled();
  });

  it("locks the trigger while copying", () => {
    copy.isPending = true;
    render(<FlagCopyDialog flag={flag} />);

    expect(trigger()).toBeDisabled();
  });

  describe("accessibility", () => {
    it("has no axe violations", async () => {
      const { container } = render(<FlagCopyDialog flag={flag} />);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with the dialog open", async () => {
      await openDialog();

      await expectNoA11yViolations(document.body);
    });
  });
});
