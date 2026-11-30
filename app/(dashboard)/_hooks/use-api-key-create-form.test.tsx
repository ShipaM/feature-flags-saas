import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type CreateApiKey, useApiKeyCreateForm } from "./use-api-key-create-form";

const createAction = (run: CreateApiKey["run"] = vi.fn().mockResolvedValue({})) => ({
  run: vi.fn(run),
  isPending: false,
});

// handleSubmit expects a submit event; a stub with preventDefault is enough
const submit = (onSubmit: (e?: React.BaseSyntheticEvent) => Promise<void>) =>
  act(() => onSubmit({ preventDefault() {}, persist() {} } as React.BaseSyntheticEvent));

describe("useApiKeyCreateForm", () => {
  it("starts with an empty name, dev environment and server type", () => {
    const { result } = renderHook(() => useApiKeyCreateForm(createAction()));

    expect(result.current.form.getValues()).toEqual({
      name: "",
      environment: "dev",
      type: "server",
    });
  });

  it("sends valid values to create and resets the form", async () => {
    const create = createAction();
    const { result } = renderHook(() => useApiKeyCreateForm(create));

    act(() => {
      result.current.form.setValue("name", "Backend");
      result.current.form.setValue("environment", "prod");
      result.current.form.setValue("type", "client");
    });
    await submit(result.current.onSubmit);

    expect(create.run).toHaveBeenCalledWith({
      name: "Backend",
      environment: "prod",
      type: "client",
    });
    expect(result.current.form.getValues("name")).toBe("");
  });

  it("trims the name before sending it", async () => {
    const create = createAction();
    const { result } = renderHook(() => useApiKeyCreateForm(create));

    act(() => result.current.form.setValue("name", "  Backend  "));
    await submit(result.current.onSubmit);

    expect(create.run).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Backend" }),
    );
  });

  it("does not call create when the name is empty", async () => {
    const create = createAction();
    const { result } = renderHook(() => useApiKeyCreateForm(create));

    await submit(result.current.onSubmit);

    expect(create.run).not.toHaveBeenCalled();
    expect(result.current.form.getFieldState("name").error?.message).toBe(
      "Enter a name",
    );
  });

  it("rejects a name longer than 100 characters", async () => {
    const create = createAction();
    const { result } = renderHook(() => useApiKeyCreateForm(create));

    act(() => result.current.form.setValue("name", "x".repeat(101)));
    await submit(result.current.onSubmit);

    expect(create.run).not.toHaveBeenCalled();
    expect(result.current.form.getFieldState("name").error?.message).toBe(
      "At most 100 characters",
    );
  });

  it("keeps the entered values and does not throw when create fails", async () => {
    const create = createAction(() => Promise.reject(new Error("boom")));
    const { result } = renderHook(() => useApiKeyCreateForm(create));

    act(() => result.current.form.setValue("name", "Backend"));
    await expect(submit(result.current.onSubmit)).resolves.toBeUndefined();

    expect(result.current.form.getValues("name")).toBe("Backend");
  });
});
