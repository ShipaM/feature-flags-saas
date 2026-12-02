import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useFlagMutations } from "./use-flag-mutations";

const toggle = vi.fn();
const update = vi.fn();
const remove = vi.fn();
const copy = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedures
const mutation =
  (fn: (input: unknown) => Promise<unknown>) =>
  (opts: Record<string, unknown>) => ({ mutationFn: fn, ...opts });

const trpc = {
  flag: {
    toggle: { mutationOptions: mutation((i) => toggle(i)) },
    update: { mutationOptions: mutation((i) => update(i)) },
    delete: { mutationOptions: mutation((i) => remove(i)) },
    copyToEnvironment: { mutationOptions: mutation((i) => copy(i)) },
    list: { pathFilter: () => ({ queryKey: ["flag", "list"] }) },
  },
};

vi.mock("@/lib/trpc/client", () => ({ useTRPC: () => trpc }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const renderMutations = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...renderHook(() => useFlagMutations(), { wrapper }), invalidate };
};

beforeEach(() => {
  vi.clearAllMocks();
  toggle.mockResolvedValue({});
  update.mockResolvedValue({});
  remove.mockResolvedValue({});
  copy.mockResolvedValue({});
});

describe("useFlagMutations", () => {
  it("toggles a flag, confirms it and refetches the list", async () => {
    const { result, invalidate } = renderMutations();

    await act(() =>
      result.current.setEnabled.mutateAsync({ id: 3, enabled: true }),
    );

    expect(toggle).toHaveBeenCalledWith({ id: 3, enabled: true });
    expect(toast.success).toHaveBeenCalledWith("Flag updated");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["flag", "list"] });
  });

  it("changes the rollout through update", async () => {
    const { result } = renderMutations();

    await act(() =>
      result.current.setRollout.mutateAsync({ id: 3, rollout: 40 }),
    );

    expect(update).toHaveBeenCalledWith({ id: 3, rollout: 40 });
    expect(toast.success).toHaveBeenCalledWith("Flag updated");
  });

  it("deletes a flag", async () => {
    const { result } = renderMutations();

    await act(() => result.current.remove.mutateAsync({ id: 3 }));

    expect(remove).toHaveBeenCalledWith({ id: 3 });
    expect(toast.success).toHaveBeenCalledWith("Flag deleted");
  });

  it("copies a flag into another environment and refetches the list", async () => {
    const { result, invalidate } = renderMutations();

    await act(() =>
      result.current.copy.mutateAsync({ id: 3, targetEnvironment: "prod" }),
    );

    expect(copy).toHaveBeenCalledWith({ id: 3, targetEnvironment: "prod" });
    expect(toast.success).toHaveBeenCalledWith("Flag copied");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["flag", "list"] });
  });

  it("resolves only after the list is refetched", async () => {
    // RolloutSlider keeps its draft until mutateAsync settles, so the refetch
    // must finish first or the slider would flash the old value
    let finishRefetch!: () => void;
    const { result, invalidate } = renderMutations();
    invalidate.mockReturnValue(new Promise<void>((r) => (finishRefetch = r)));

    let settled = false;
    act(() => {
      result.current.setRollout
        .mutateAsync({ id: 3, rollout: 40 })
        .then(() => (settled = true));
    });

    await waitFor(() => expect(invalidate).toHaveBeenCalled());
    expect(settled).toBe(false);

    await act(async () => finishRefetch());

    await waitFor(() => expect(settled).toBe(true));
  });

  it.each([
    ["setEnabled", toggle, { id: 3, enabled: true }],
    ["setRollout", update, { id: 3, rollout: 40 }],
    ["remove", remove, { id: 3 }],
    ["copy", copy, { id: 3, targetEnvironment: "prod" }],
  ] as const)("shows the error when %s fails", async (name, procedure, input) => {
    procedure.mockRejectedValue(new Error("Flag not found"));
    const { result, invalidate } = renderMutations();

    act(() => {
      // each mutation takes its own input shape
      (result.current[name].mutate as (v: unknown) => void)(input);
    });

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Flag not found"),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("tracks pending state per mutation", async () => {
    toggle.mockReturnValue(new Promise(() => {}));
    const { result } = renderMutations();

    act(() => result.current.setEnabled.mutate({ id: 3, enabled: true }));

    await waitFor(() => expect(result.current.setEnabled.isPending).toBe(true));
    expect(result.current.setRollout.isPending).toBe(false);
    expect(result.current.remove.isPending).toBe(false);
  });
});
