import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUpdateMemberRole } from "./use-update-member-role";

const updateRole = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedure
const trpc = {
  member: {
    updateRole: {
      mutationOptions: (opts: Record<string, unknown>) => ({
        mutationFn: (input: unknown) => updateRole(input),
        ...opts,
      }),
    },
    list: { pathFilter: () => ({ queryKey: ["member", "list"] }) },
  },
};

vi.mock("@/lib/trpc/client", () => ({ useTRPC: () => trpc }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const renderUpdate = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...renderHook(() => useUpdateMemberRole(), { wrapper }), invalidate };
};

beforeEach(() => {
  vi.clearAllMocks();
  updateRole.mockResolvedValue({ id: 2, email: "dev@acme.co", role: "admin" });
});

describe("useUpdateMemberRole", () => {
  it("updates the role, confirms it and refetches the members", async () => {
    const { result, invalidate } = renderUpdate();

    await act(() => result.current.mutateAsync({ id: 2, role: "admin" }));

    expect(updateRole).toHaveBeenCalledWith({ id: 2, role: "admin" });
    expect(toast.success).toHaveBeenCalledWith("Role updated for dev@acme.co");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["member", "list"] });
  });

  it("exposes the picked role while saving", async () => {
    let resolve!: (v: unknown) => void;
    updateRole.mockReturnValue(new Promise((r) => (resolve = r)));
    const { result } = renderUpdate();

    act(() => result.current.mutate({ id: 2, role: "readonly" }));

    await waitFor(() => expect(result.current.isPending).toBe(true));
    expect(result.current.variables).toEqual({ id: 2, role: "readonly" });

    await act(async () => resolve({ id: 2, email: "dev@acme.co" }));

    await waitFor(() => expect(result.current.isPending).toBe(false));
  });

  it("shows the server error and does not refetch", async () => {
    updateRole.mockRejectedValue(new Error("You cannot change your own role"));
    const { result, invalidate } = renderUpdate();

    act(() => result.current.mutate({ id: 1, role: "admin" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("You cannot change your own role"),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(invalidate).not.toHaveBeenCalled();
  });
});
