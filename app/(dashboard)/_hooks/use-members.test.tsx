import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMembers } from "./use-members";

const me = vi.fn();
const list = vi.fn();

// Minimal stand-in for the tRPC proxy: real TanStack Query, fake procedures
const trpc = {
  me: { queryOptions: () => ({ queryKey: ["me"], queryFn: () => me() }) },
  member: {
    list: {
      queryOptions: () => ({
        queryKey: ["member", "list"],
        queryFn: () => list(),
      }),
    },
  },
};

vi.mock("@/lib/trpc/client", () => ({ useTRPC: () => trpc }));

const members = [
  { id: 1, email: "owner@acme.co", role: "owner" },
  { id: 2, email: "dev@acme.co", role: "developer" },
];

const renderMembers = () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useMembers(), { wrapper });
};

beforeEach(() => {
  vi.clearAllMocks();
  me.mockResolvedValue({ id: 1, role: "owner" });
  list.mockResolvedValue(members);
});

describe("useMembers", () => {
  it("is loading until both the user and the members arrive", () => {
    const { result } = renderMembers();

    expect(result.current.members).toBeUndefined();
    expect(result.current.isError).toBe(false);
  });

  it("returns the members and who the current user is", async () => {
    const { result } = renderMembers();

    await waitFor(() => expect(result.current.members).toEqual(members));
    expect(result.current.meId).toBe(1);
    expect(result.current.isOwner).toBe(true);
  });

  it("holds the members back until the current user is known", async () => {
    let resolveMe!: (v: unknown) => void;
    me.mockReturnValue(new Promise((r) => (resolveMe = r)));
    const { result } = renderMembers();

    await waitFor(() => expect(list).toHaveBeenCalled());
    // the list is loaded, but without "me" the rows could not mark "(you)"
    expect(result.current.members).toBeUndefined();

    resolveMe({ id: 1, role: "owner" });

    await waitFor(() => expect(result.current.members).toEqual(members));
  });

  it("is not owner for an admin", async () => {
    me.mockResolvedValue({ id: 2, role: "admin" });
    const { result } = renderMembers();

    await waitFor(() => expect(result.current.members).toBeDefined());
    expect(result.current.isOwner).toBe(false);
  });

  it("reports an error when the members cannot be loaded", async () => {
    list.mockRejectedValue(new Error("Forbidden"));
    const { result } = renderMembers();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.members).toBeUndefined();
  });

  it("reports an error when the current user cannot be loaded", async () => {
    me.mockRejectedValue(new Error("Unauthorized"));
    const { result } = renderMembers();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.members).toBeUndefined();
  });
});
