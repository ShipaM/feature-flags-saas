import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { useApiKeys } from "../_hooks";
import { ApiKeysPanel } from "./api-keys-panel";

// Data and mutations come from tRPC; the panel itself only wires the pieces together
vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useApiKeys: vi.fn(),
}));

const useApiKeysMock = vi.mocked(useApiKeys);

const action = () => ({ run: vi.fn(), isPending: false });

const state = (
  overrides: Partial<ReturnType<typeof useApiKeys>> = {},
): ReturnType<typeof useApiKeys> => ({
  keys: [
    {
      id: 1,
      projectId: 42,
      name: "Backend",
      environment: "dev",
      type: "server",
      keyPrefix: "ff_dev_ab12",
      createdAt: new Date(2026, 0, 5, 14, 30),
      revokedAt: null,
    },
  ],
  create: { run: vi.fn().mockResolvedValue({}), isPending: false },
  rotate: action(),
  revoke: action(),
  secret: null,
  closeSecret: vi.fn(),
  ...overrides,
});

beforeEach(() => {
  useApiKeysMock.mockReset();
});

describe("ApiKeysPanel", () => {
  it("loads the keys of the given project", () => {
    useApiKeysMock.mockReturnValue(state());

    render(<ApiKeysPanel projectId={42} />);

    expect(useApiKeysMock).toHaveBeenCalledWith(42);
  });

  it("renders the create form and the keys table", () => {
    useApiKeysMock.mockReturnValue(state());

    render(<ApiKeysPanel projectId={42} />);

    expect(
      screen.getByRole("form", { name: "Create API key" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("rowheader", { name: "Backend" }),
    ).toBeInTheDocument();
  });

  it("passes the form values to create", async () => {
    const user = userEvent.setup();
    const s = state();

    useApiKeysMock.mockReturnValue(s);

    render(<ApiKeysPanel projectId={42} />);

    await user.type(screen.getByRole("textbox", { name: "Name" }), "Mobile");
    await user.click(screen.getByRole("button", { name: "Create key" }));

    expect(s.create.run).toHaveBeenCalledWith({
      name: "Mobile",
      environment: "dev",
      type: "server",
    });
  });

  it("passes rotate to the table", async () => {
    const user = userEvent.setup();
    const s = state();

    useApiKeysMock.mockReturnValue(s);

    render(<ApiKeysPanel projectId={42} />);

    await user.click(
      screen.getByRole("button", { name: "Rotate key Backend" }),
    );
    await user.click(screen.getByRole("button", { name: "Rotate" }));

    expect(s.rotate.run).toHaveBeenCalledWith(1);
  });

  it("shows no secret dialog without a secret", () => {
    useApiKeysMock.mockReturnValue(state());

    render(<ApiKeysPanel projectId={42} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the secret once and closes it through closeSecret", async () => {
    const user = userEvent.setup();
    const s = state({ secret: { name: "Mobile", key: "ff_dev_secret" } });

    useApiKeysMock.mockReturnValue(s);

    render(<ApiKeysPanel projectId={42} />);

    expect(
      screen.getByRole("dialog", { name: "Key Mobile created" }),
    ).toHaveTextContent("ff_dev_secret");

    await user.click(screen.getByRole("button", { name: "I saved the key" }));

    expect(s.closeSecret).toHaveBeenCalledOnce();
  });

  describe("accessibility", () => {
    it("has no axe violations", async () => {
      useApiKeysMock.mockReturnValue(state());

      const { container } = render(<ApiKeysPanel projectId={42} />);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations while loading", async () => {
      useApiKeysMock.mockReturnValue(state({ keys: undefined }));

      const { container } = render(<ApiKeysPanel projectId={42} />);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with the secret dialog open", async () => {
      useApiKeysMock.mockReturnValue(
        state({ secret: { name: "Mobile", key: "ff_dev_secret" } }),
      );

      render(<ApiKeysPanel projectId={42} />);

      await expectNoA11yViolations(document.body);
    });
  });
});
