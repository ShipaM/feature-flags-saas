import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { SecretKeyDialog } from "./secret-key-dialog";

const secret = { name: "Backend", key: "ff_dev_s3cr3t" };

const writeText = vi.fn();

beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  // userEvent.setup() installs its own clipboard, so stub it after setup
});

const setup = (value: typeof secret | null = secret) => {
  const user = userEvent.setup();
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  const onClose = vi.fn();
  render(<SecretKeyDialog secret={value} onClose={onClose} />);
  return { user, onClose };
};

describe("SecretKeyDialog", () => {
  it("is closed while there is no secret", () => {
    setup(null);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the key once with a warning", () => {
    setup();

    const dialog = screen.getByRole("dialog", { name: "Key Backend created" });

    expect(dialog).toHaveTextContent("We will not show it again.");
    expect(dialog).toHaveTextContent("ff_dev_s3cr3t");
  });

  it("copies the key to the clipboard", async () => {
    const { user } = setup();

    await user.click(screen.getByRole("button", { name: "Copy" }));

    expect(writeText).toHaveBeenCalledWith("ff_dev_s3cr3t");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("closes only through the confirm button", async () => {
    const { user, onClose } = setup();

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "I saved the key" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  describe("accessibility", () => {
    it("labels the key and ties it to the copy button", () => {
      setup();

      expect(screen.getByLabelText("Secret API key")).toHaveTextContent(
        "ff_dev_s3cr3t",
      );
      expect(screen.getByRole("button", { name: "Copy" })).toHaveAccessibleDescription(
        "ff_dev_s3cr3t",
      );
    });

    it("announces a successful copy", async () => {
      const { user } = setup();

      const status = screen.getByRole("status");

      expect(status).toBeEmptyDOMElement();

      await user.click(screen.getByRole("button", { name: "Copy" }));

      expect(status).toHaveTextContent("Key copied to clipboard");
    });

    it("has no axe violations", async () => {
      setup();

      await expectNoA11yViolations(document.body);
    });
  });
});
