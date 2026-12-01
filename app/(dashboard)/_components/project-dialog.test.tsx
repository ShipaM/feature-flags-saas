import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { ProjectDialog } from "./project-dialog";

const create = vi.fn();
const refresh = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedure
vi.mock("@/lib/trpc/client", () => ({
  useTRPC: () => ({
    project: {
      create: {
        mutationOptions: (opts: Record<string, unknown>) => ({
          mutationFn: create,
          ...opts,
        }),
      },
    },
  }),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const renderDialog = async () => {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const user = userEvent.setup();
  const utils = render(
    <QueryClientProvider client={client}>
      <ProjectDialog />
    </QueryClientProvider>,
  );

  await user.click(screen.getByRole("button", { name: "New project" }));

  return { ...utils, user };
};

const nameInput = () => screen.getByRole("textbox", { name: "Name" });
const submit = () => screen.getByRole("button", { name: "Create project" });

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({ id: 1, name: "Main App" });
});

describe("ProjectDialog", () => {
  it("opens a form to create a project", async () => {
    await renderDialog();

    expect(
      screen.getByRole("dialog", { name: "New project" }),
    ).toHaveAccessibleDescription("Create a project in your organization.");
  });

  it("cannot submit a blank name", async () => {
    const { user } = await renderDialog();

    expect(submit()).toBeDisabled();

    await user.type(nameInput(), "   ");

    expect(submit()).toBeDisabled();
  });

  it("creates the project with a trimmed name, then closes and refreshes", async () => {
    const { user } = await renderDialog();

    await user.type(nameInput(), "  Main App  ");
    await user.click(submit());

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(create.mock.calls[0][0]).toEqual({ name: "Main App" });
    expect(toast.success).toHaveBeenCalledWith('Project "Main App" created');
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the dialog open and reports a failure", async () => {
    create.mockRejectedValue(new Error("Name taken"));
    const { user } = await renderDialog();

    await user.type(nameInput(), "Main App");
    await user.click(submit());

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Name taken"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(nameInput()).toHaveValue("Main App");
  });

  it("submits with Enter", async () => {
    const { user } = await renderDialog();

    await user.type(nameInput(), "Main App{Enter}");

    await waitFor(() => expect(create).toHaveBeenCalled());
  });

  describe("accessibility", () => {
    it("focuses the name field when opened", async () => {
      await renderDialog();

      expect(nameInput()).toHaveFocus();
    });

    it("returns focus to the trigger on Escape", async () => {
      const { user } = await renderDialog();

      await user.keyboard("{Escape}");

      expect(screen.getByRole("button", { name: "New project" })).toHaveFocus();
    });

    it("has no axe violations when open", async () => {
      await renderDialog();

      await expectNoA11yViolations(document.body);
    });
  });
});
