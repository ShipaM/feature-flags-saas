import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useApiKeys } from "./use-api-keys";

const list = vi.fn();
const create = vi.fn();
const rotate = vi.fn();
const revoke = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedures
const mutation =
  (fn: (input: unknown) => Promise<unknown>) =>
  (opts: Record<string, unknown>) => ({ mutationFn: fn, ...opts });

const trpc = {
  apiKeys: {
    list: {
      queryOptions: (input: { projectId: number }) => ({
        queryKey: ["apiKeys", "list", input],
        queryFn: () => list(input),
      }),
      pathFilter: () => ({ queryKey: ["apiKeys", "list"] }),
    },
    create: { mutationOptions: mutation((i) => create(i)) },
    rotate: { mutationOptions: mutation((i) => rotate(i)) },
    revoke: { mutationOptions: mutation((i) => revoke(i)) },
  },
};

vi.mock("@/lib/trpc/client", () => ({ useTRPC: () => trpc }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const keys = [{ id: 1, name: "Backend" }];

const renderApiKeys = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useApiKeys(42), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue(keys);
});

describe("useApiKeys", () => {
  it("loads the keys of the project", async () => {
    const { result } = renderApiKeys();

    expect(result.current.keys).toBeUndefined(); // loading
    await waitFor(() => expect(result.current.keys).toEqual(keys));
    expect(list).toHaveBeenCalledWith({ projectId: 42 });
  });

  it("starts with no secret and nothing pending", () => {
    const { result } = renderApiKeys();

    expect(result.current.secret).toBeNull();
    expect(result.current.create.isPending).toBe(false);
    expect(result.current.rotate.isPending).toBe(false);
    expect(result.current.revoke.isPending).toBe(false);
  });

  it("creates a key for the project, shows its secret and refetches the list", async () => {
    create.mockResolvedValue({ id: 2, name: "Mobile", key: "ff_dev_secret" });
    const { result } = renderApiKeys();
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1));

    await act(() =>
      result.current.create.run({
        name: "Mobile",
        environment: "dev",
        type: "client",
      }),
    );

    expect(create).toHaveBeenCalledWith({
      projectId: 42,
      name: "Mobile",
      environment: "dev",
      type: "client",
    });
    expect(result.current.secret).toEqual({
      name: "Mobile",
      key: "ff_dev_secret",
    });
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
  });

  it("rejects create.run and shows an error toast when creation fails", async () => {
    create.mockRejectedValue(new Error("Name taken"));
    const { result } = renderApiKeys();

    await act(() =>
      expect(
        result.current.create.run({
          name: "Mobile",
          environment: "dev",
          type: "client",
        }),
      ).rejects.toThrow("Name taken"),
    );

    expect(toast.error).toHaveBeenCalledWith("Name taken");
    expect(result.current.secret).toBeNull();
  });

  it("rotates a key and shows the new secret", async () => {
    rotate.mockResolvedValue({ id: 1, name: "Backend", key: "ff_new" });
    const { result } = renderApiKeys();

    act(() => result.current.rotate.run(1));

    await waitFor(() =>
      expect(result.current.secret).toEqual({ name: "Backend", key: "ff_new" }),
    );
    expect(rotate).toHaveBeenCalledWith({ id: 1 });
  });

  it("revokes a key and confirms it with a toast", async () => {
    revoke.mockResolvedValue({ id: 1, name: "Backend" });
    const { result } = renderApiKeys();

    act(() => result.current.revoke.run(1));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith('Key "Backend" revoked'),
    );
    expect(revoke).toHaveBeenCalledWith({ id: 1 });
    expect(result.current.secret).toBeNull();
  });

  it("shows an error toast when revoking fails", async () => {
    revoke.mockRejectedValue(new Error("Forbidden"));
    const { result } = renderApiKeys();

    act(() => result.current.revoke.run(1));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Forbidden"));
  });

  it("reports pending state while a mutation runs", async () => {
    let finish!: (v: unknown) => void;
    revoke.mockReturnValue(new Promise((r) => (finish = r)));
    const { result } = renderApiKeys();

    act(() => result.current.revoke.run(1));

    await waitFor(() => expect(result.current.revoke.isPending).toBe(true));
    await act(async () => finish({ id: 1, name: "Backend" }));
    await waitFor(() => expect(result.current.revoke.isPending).toBe(false));
  });

  it("forgets the secret when it is closed", async () => {
    rotate.mockResolvedValue({ id: 1, name: "Backend", key: "ff_new" });
    const { result } = renderApiKeys();

    act(() => result.current.rotate.run(1));
    await waitFor(() => expect(result.current.secret).not.toBeNull());

    act(() => result.current.closeSecret());

    expect(result.current.secret).toBeNull();
  });
});
