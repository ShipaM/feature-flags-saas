import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ENVIRONMENTS, KEY_TYPES } from "@/shared/constants";
import { expectNoA11yViolations } from "@/tests/axe";
import type { CreateApiKey } from "../_hooks";
import { ApiKeyCreateForm } from "./api-key-create-form";

const createAction = (overrides: Partial<CreateApiKey> = {}): CreateApiKey => ({
  run: vi.fn().mockResolvedValue({}),
  isPending: false,
  ...overrides,
});

const name = () => screen.getByRole("textbox", { name: "Name" });
const environment = () => screen.getByRole("combobox", { name: "Environment" });
const type = () => screen.getByRole("combobox", { name: "Type" });
const submit = () => screen.getByRole("button", { name: "Create key" });

describe("ApiKeyCreateForm", () => {
  it("renders the fields with their defaults", () => {
    render(<ApiKeyCreateForm create={createAction()} />);

    expect(name()).toHaveValue("");
    expect(environment()).toHaveValue("dev");
    expect(type()).toHaveValue("server");
    expect(submit()).toBeEnabled();
  });

  it("offers every environment and key type", () => {
    render(<ApiKeyCreateForm create={createAction()} />);

    const values = (select: HTMLElement) =>
      within(select)
        .getAllByRole("option")
        .map((o) => (o as HTMLOptionElement).value);

    expect(values(environment())).toEqual([...ENVIRONMENTS]);
    expect(values(type())).toEqual([...KEY_TYPES]);
  });

  it("creates a key with the entered values and clears the form", async () => {
    const user = userEvent.setup();
    const create = createAction();
    render(<ApiKeyCreateForm create={create} />);

    await user.type(name(), "Backend");
    await user.selectOptions(environment(), "prod");
    await user.selectOptions(type(), "client");
    await user.click(submit());

    expect(create.run).toHaveBeenCalledWith({
      name: "Backend",
      environment: "prod",
      type: "client",
    });
    expect(name()).toHaveValue("");
    expect(environment()).toHaveValue("dev");
  });

  it("keeps the entered values when creation fails", async () => {
    const user = userEvent.setup();
    const create = createAction({
      run: vi.fn().mockRejectedValue(new Error("boom")),
    });

    render(<ApiKeyCreateForm create={create} />);

    await user.type(name(), "Backend");
    await user.click(submit());

    expect(create.run).toHaveBeenCalledOnce();
    expect(name()).toHaveValue("Backend");
  });

  it("shows a validation error and does not create when the name is empty", async () => {
    const user = userEvent.setup();
    const create = createAction();

    render(<ApiKeyCreateForm create={create} />);

    await user.click(submit());

    expect(await screen.findByRole("alert")).toHaveTextContent("Enter a name");
    expect(create.run).not.toHaveBeenCalled();
  });

  it("shows the pending state while creating", () => {
    render(<ApiKeyCreateForm create={createAction({ isPending: true })} />);

    expect(screen.getByRole("button", { name: "Creating…" })).toBeDisabled();
  });

  describe("accessibility", () => {
    it("is a named form", () => {
      render(<ApiKeyCreateForm create={createAction()} />);

      expect(
        screen.getByRole("form", { name: "Create API key" }),
      ).toBeInTheDocument();
    });

    it("marks the name as required and valid before submitting", () => {
      render(<ApiKeyCreateForm create={createAction()} />);

      expect(name()).toHaveAttribute("aria-required", "true");
      expect(name()).toHaveAttribute("aria-invalid", "false");
      expect(name()).not.toHaveAttribute("aria-describedby");
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("marks the name invalid, links it to the error and focuses it", async () => {
      const user = userEvent.setup();

      render(<ApiKeyCreateForm create={createAction()} />);

      await user.click(submit());
      await screen.findByRole("alert");

      expect(name()).toHaveFocus();
      expect(name()).toHaveAttribute("aria-invalid", "true");
      expect(name()).toHaveAccessibleDescription("Enter a name");
    });

    it("clears the error state once a valid key is created", async () => {
      const user = userEvent.setup();

      render(<ApiKeyCreateForm create={createAction()} />);

      await user.click(submit());
      await screen.findByRole("alert");
      await user.type(name(), "Backend");
      await user.click(submit());

      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(name()).toHaveAttribute("aria-invalid", "false");
    });

    it("marks the form busy while pending", () => {
      render(<ApiKeyCreateForm create={createAction({ isPending: true })} />);

      expect(screen.getByRole("form")).toHaveAttribute("aria-busy", "true");
    });

    it("follows a logical tab order", async () => {
      const user = userEvent.setup();

      render(<ApiKeyCreateForm create={createAction()} />);

      await user.tab();

      expect(name()).toHaveFocus();

      await user.tab();

      expect(environment()).toHaveFocus();

      await user.tab();

      expect(type()).toHaveFocus();

      await user.tab();

      expect(submit()).toHaveFocus();
    });

    it("can be submitted with the keyboard", async () => {
      const user = userEvent.setup();
      const create = createAction();

      render(<ApiKeyCreateForm create={create} />);

      await user.type(name(), "Backend{Enter}");

      expect(create.run).toHaveBeenCalledOnce();
    });

    it("has no axe violations initially", async () => {
      const { container } = render(
        <ApiKeyCreateForm create={createAction()} />,
      );

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with an error", async () => {
      const user = userEvent.setup();

      const { container } = render(
        <ApiKeyCreateForm create={createAction()} />,
      );

      await user.click(submit());
      await screen.findByRole("alert");

      await expectNoA11yViolations(container);
    });

    it("has no axe violations while pending", async () => {
      const { container } = render(
        <ApiKeyCreateForm create={createAction({ isPending: true })} />,
      );

      await expectNoA11yViolations(container);
    });
  });
});
