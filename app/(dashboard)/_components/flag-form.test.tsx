import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TRPCClientError } from "@trpc/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { EditableFlag } from "../_types";
import { FlagForm } from "./flag-form";

const create = vi.fn();
const update = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedures
const trpc = {
  flag: {
    create: { mutationOptions: () => ({ mutationFn: create }) },
    update: { mutationOptions: () => ({ mutationFn: update }) },
    list: { pathFilter: () => ({ queryKey: ["flag", "list"] }) },
  },
};

vi.mock("@/lib/trpc/client", () => ({ useTRPC: () => trpc }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const flag: EditableFlag = {
  id: 3,
  key: "beta",
  description: "Old text",
  enabled: true,
  rollout: 30,
  environment: "staging",
};

const renderForm = (value?: EditableFlag) => {
  const onDone = vi.fn();
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const utils = render(
    <QueryClientProvider client={client}>
      <FlagForm projectId={7} environment="dev" flag={value} onDone={onDone} />
    </QueryClientProvider>,
  );

  return { ...utils, onDone, user: userEvent.setup() };
};

const keyInput = () => screen.getByRole("textbox", { name: "Key" });

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({});
  update.mockResolvedValue({});
});

describe("FlagForm", () => {
  describe("create", () => {
    it("starts empty in the current environment", () => {
      renderForm();

      expect(keyInput()).toHaveValue("");
      expect(screen.getByRole("combobox", { name: "Environment" })).toHaveValue(
        "dev",
      );
      expect(screen.getByRole("switch", { name: "Enabled" })).not.toBeChecked();
      expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    });

    it("creates the flag and closes", async () => {
      const { user, onDone } = renderForm();

      await user.type(keyInput(), "new-checkout");
      await user.selectOptions(
        screen.getByRole("combobox", { name: "Environment" }),
        "prod",
      );
      await user.click(screen.getByRole("switch", { name: "Enabled" }));
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(onDone).toHaveBeenCalled());
      expect(create.mock.calls[0][0]).toEqual({
        projectId: 7,
        key: "new-checkout",
        environment: "prod",
        description: undefined,
        enabled: true,
        rollout: 0,
      });
      expect(toast.success).toHaveBeenCalledWith('Flag "new-checkout" created');
    });

    it("rejects an invalid key without calling the server", async () => {
      const { user } = renderForm();

      await user.type(keyInput(), "Bad Key");
      await user.click(screen.getByRole("button", { name: "Create" }));

      expect(
        await screen.findByText(
          "Only lowercase letters, digits, hyphens and underscores",
        ),
      ).toBeInTheDocument();
      expect(create).not.toHaveBeenCalled();
    });

    it("shows a taken key next to the field", async () => {
      create.mockRejectedValue(
        new TRPCClientError("Conflict", {
          result: { error: { data: { code: "CONFLICT" } } },
        } as never),
      );
      const { user, onDone } = renderForm();

      await user.type(keyInput(), "beta");
      await user.click(screen.getByRole("button", { name: "Create" }));

      expect(
        await screen.findByText('"beta" already exists in dev'),
      ).toBeInTheDocument();
      expect(onDone).not.toHaveBeenCalled();
    });

    it("reports other errors in a toast", async () => {
      create.mockRejectedValue(new Error("Server is down"));
      const { user, onDone } = renderForm();

      await user.type(keyInput(), "beta");
      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Server is down"),
      );
      expect(onDone).not.toHaveBeenCalled();
    });
  });

  describe("edit", () => {
    it("is filled with the flag and locks the key", () => {
      renderForm(flag);

      expect(keyInput()).toHaveValue("beta");
      expect(keyInput()).toBeDisabled();
      expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(
        "Old text",
      );
      expect(screen.queryByRole("combobox", { name: "Environment" })).not.toBeInTheDocument();
      expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "30");
      expect(screen.getByRole("switch", { name: "Enabled" })).toBeChecked();
    });

    it("saves and clears an emptied description", async () => {
      const { user, onDone } = renderForm(flag);

      await user.clear(screen.getByRole("textbox", { name: "Description" }));
      await user.click(screen.getByRole("button", { name: "Save" }));

      await waitFor(() => expect(onDone).toHaveBeenCalled());
      expect(update.mock.calls[0][0]).toEqual({
        id: 3,
        description: null,
        enabled: true,
        rollout: 30,
      });
      expect(toast.success).toHaveBeenCalledWith('Flag "beta" updated');
    });
  });

  describe("accessibility", () => {
    it("labels every field", () => {
      renderForm();

      expect(keyInput()).toBeInTheDocument();
      expect(screen.getByRole("textbox", { name: "Description" })).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "Environment" })).toBeInTheDocument();
      expect(screen.getByRole("slider", { name: "Rollout: 0%" })).toBeInTheDocument();
      expect(screen.getByRole("switch", { name: "Enabled" })).toBeInTheDocument();
    });

    it("describes the key with its format hint", () => {
      renderForm();

      expect(keyInput()).toHaveAccessibleDescription(
        "Lowercase letters, digits, hyphens and underscores.",
      );
    });

    it("marks an invalid key and links the error to it", async () => {
      const { user } = renderForm();

      await user.click(screen.getByRole("button", { name: "Create" }));

      await waitFor(() => expect(keyInput()).toHaveAttribute("aria-invalid", "true"));
      expect(keyInput()).toHaveAccessibleDescription(/Enter a key/);
    });

    it("has no axe violations when creating", async () => {
      const { container } = renderForm();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations when editing", async () => {
      const { container } = renderForm(flag);

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with errors shown", async () => {
      const { container, user } = renderForm();

      await user.click(screen.getByRole("button", { name: "Create" }));
      await screen.findByText("Enter a key");

      await expectNoA11yViolations(container);
    });
  });
});
