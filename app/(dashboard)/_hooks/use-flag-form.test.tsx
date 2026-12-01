import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EditableFlag } from "../_types";
import { useFlagForm } from "./use-flag-form";

const create = vi.fn();
const update = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedures
const trpc = {
  flag: {
    create: { mutationOptions: () => ({ mutationFn: (i: unknown) => create(i) }) },
    update: { mutationOptions: () => ({ mutationFn: (i: unknown) => update(i) }) },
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

const conflict = () =>
  new TRPCClientError("Conflict", {
    result: { error: { data: { code: "CONFLICT" } } },
  } as never);

const renderForm = (value?: EditableFlag) => {
  const onDone = vi.fn();
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => useFlagForm({ projectId: 7, environment: "dev", flag: value, onDone }),
    { wrapper },
  );
  return { ...hook, onDone, invalidate };
};

// Fill the form like a user would, then submit
const submit = async (
  result: { current: ReturnType<typeof useFlagForm> },
  values: Partial<Record<"key" | "description" | "environment", string>> &
    Partial<{ rollout: number; enabled: boolean }> = {},
) => {
  for (const [name, value] of Object.entries(values)) {
    act(() => result.current.form.setValue(name as never, value as never));
  }
  await act(() => result.current.onSubmit());
};

// formState only updates for fields a render subscribed to, so read the live state
const keyError = (result: { current: ReturnType<typeof useFlagForm> }) =>
  result.current.form.getFieldState("key").error?.message;

beforeEach(() => {
  vi.clearAllMocks();
  create.mockResolvedValue({});
  update.mockResolvedValue({});
});

describe("useFlagForm", () => {
  describe("defaults", () => {
    it("starts empty in the current environment for a new flag", () => {
      const { result } = renderForm();

      expect(result.current.isEdit).toBe(false);
      expect(result.current.form.getValues()).toEqual({
        key: "",
        description: "",
        environment: "dev",
        rollout: 0,
        enabled: false,
      });
    });

    it("starts from the flag when editing", () => {
      const { result } = renderForm(flag);

      expect(result.current.isEdit).toBe(true);
      expect(result.current.form.getValues()).toEqual({
        key: "beta",
        description: "Old text",
        environment: "staging",
        rollout: 30,
        enabled: true,
      });
    });

    it("turns a missing description into an empty field", () => {
      const { result } = renderForm({ ...flag, description: null });

      expect(result.current.form.getValues("description")).toBe("");
    });
  });

  describe("create", () => {
    it("creates the flag, refetches the list, confirms and finishes", async () => {
      const { result, onDone, invalidate } = renderForm();

      await submit(result, {
        key: "new-checkout",
        description: "  Checkout v2  ",
        environment: "prod",
        rollout: 25,
        enabled: true,
      });

      expect(create).toHaveBeenCalledWith({
        projectId: 7,
        key: "new-checkout",
        environment: "prod",
        description: "Checkout v2",
        enabled: true,
        rollout: 25,
      });
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ["flag", "list"] });
      expect(toast.success).toHaveBeenCalledWith('Flag "new-checkout" created');
      expect(onDone).toHaveBeenCalled();
    });

    it("sends no description when it is blank", async () => {
      const { result } = renderForm();

      await submit(result, { key: "beta", description: "   " });

      expect(create.mock.calls[0][0].description).toBeUndefined();
    });

    it("does not call the server with an invalid key", async () => {
      const { result, onDone } = renderForm();

      await submit(result, { key: "Bad Key" });

      expect(create).not.toHaveBeenCalled();
      expect(onDone).not.toHaveBeenCalled();
      expect(keyError(result)).toBe(
        "Only lowercase letters, digits, hyphens and underscores",
      );
    });

    it("puts a taken key on the key field instead of a toast", async () => {
      create.mockRejectedValue(conflict());
      const { result, onDone } = renderForm();

      await submit(result, { key: "beta", environment: "staging" });

      expect(keyError(result)).toBe('"beta" already exists in staging');
      expect(toast.error).not.toHaveBeenCalled();
      expect(onDone).not.toHaveBeenCalled();
    });

    it("reports other errors in a toast and stays open", async () => {
      create.mockRejectedValue(new Error("Server is down"));
      const { result, onDone, invalidate } = renderForm();

      await submit(result, { key: "beta" });

      expect(toast.error).toHaveBeenCalledWith("Server is down");
      expect(invalidate).not.toHaveBeenCalled();
      expect(onDone).not.toHaveBeenCalled();
    });

    it("falls back to a generic message for non-Error failures", async () => {
      create.mockRejectedValue("boom");
      const { result } = renderForm();

      await submit(result, { key: "beta" });

      expect(toast.error).toHaveBeenCalledWith("Something went wrong");
    });
  });

  describe("edit", () => {
    it("updates only the editable fields", async () => {
      const { result, onDone } = renderForm(flag);

      await submit(result, { description: "New text", rollout: 80, enabled: false });

      expect(update).toHaveBeenCalledWith({
        id: 3,
        description: "New text",
        enabled: false,
        rollout: 80,
      });
      expect(create).not.toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledWith('Flag "beta" updated');
      expect(onDone).toHaveBeenCalled();
    });

    it("clears the description with null when it is emptied", async () => {
      const { result } = renderForm(flag);

      await submit(result, { description: "  " });

      expect(update.mock.calls[0][0].description).toBeNull();
    });
  });
});
