import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { AuditLog } from "../_types";
import { AuditLogs } from "./audit-logs";

const list = vi.fn();

// Same query key shape as tRPC: placeholderData reads queryKey[1].input
vi.mock("@/lib/trpc/client", () => ({
  useTRPC: () => ({
    auditLog: {
      list: {
        queryOptions: (input: Record<string, unknown>) => ({
          queryKey: [["auditLog", "list"], { input, type: "query" }],
          queryFn: () => list(input),
        }),
      },
    },
  }),
}));

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/audit-log",
  useSearchParams: () => searchParams.current,
}));

const log = (id: number): AuditLog => ({
  id,
  organizationId: 1,
  actorId: 7,
  actorName: "Alice",
  actorEmail: "alice@example.com",
  action: "flag.toggle",
  entity: "flag",
  before: { enabled: false },
  after: { enabled: true },
  timestamp: new Date(2026, 0, 5, 14, 30, 15),
});

const page = (items: AuditLog[], total = items.length) => ({
  items,
  total,
  anchor: 100,
});

const renderLogs = (query = "") => {
  searchParams.current = new URLSearchParams(query);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const utils = render(
    <QueryClientProvider client={client}>
      <AuditLogs />
    </QueryClientProvider>,
  );

  return { ...utils, user: userEvent.setup() };
};

const lastPushedUrl = () => vi.mocked(window.history.pushState).mock.lastCall?.[2];

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window.history, "pushState").mockImplementation(() => {});
  vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
  list.mockResolvedValue(page([log(1), log(2)]));
});

describe("AuditLogs", () => {
  it("loads the first page with the default page size", async () => {
    renderLogs();

    expect(await screen.findAllByText("Alice")).toHaveLength(2);
    expect(list).toHaveBeenCalledWith({
      entity: undefined,
      action: undefined,
      page: 1,
      perPage: 10,
      anchor: undefined,
    });
  });

  it("reads filters and paging from the URL", async () => {
    list.mockResolvedValue(page([log(1)], 30));
    renderLogs("entity=member&action=member.role_update&page=2&perPage=5");

    await screen.findByText("Alice");

    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({
        entity: "member",
        action: "member.role_update",
        page: 2,
        perPage: 5,
      }),
    );
    expect(screen.getByRole("combobox", { name: "Filter by entity" })).toHaveValue(
      "member",
    );
  });

  it("ignores unknown filter values", async () => {
    renderLogs("entity=nope&action=nope&page=-1");

    await screen.findAllByText("Alice");

    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ entity: undefined, action: undefined, page: 1 }),
    );
  });

  it("writes the resolved defaults into the URL without a history entry", async () => {
    renderLogs();

    await waitFor(() =>
      expect(window.history.replaceState).toHaveBeenCalledWith(
        null,
        "",
        "/audit-log?page=1&perPage=10",
      ),
    );
  });

  it("moves an out-of-range page to the last one", async () => {
    list.mockResolvedValue(page([], 15));
    renderLogs("page=9&perPage=10");

    await waitFor(() =>
      expect(window.history.replaceState).toHaveBeenCalledWith(
        null,
        "",
        "/audit-log?page=2&perPage=10",
      ),
    );
  });

  it("goes back to page 1 when a filter changes", async () => {
    const { user } = renderLogs("page=3");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by action" }),
      "flag.delete",
    );

    const url = new URL(String(lastPushedUrl()), "http://x");

    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "1",
      perPage: "10",
      action: "flag.delete",
    });
  });

  it("clears a filter with its All option", async () => {
    const { user } = renderLogs("entity=flag");

    await user.selectOptions(
      screen.getByRole("combobox", { name: "Filter by entity" }),
      "",
    );

    expect(lastPushedUrl()).toBe("/audit-log?page=1&perPage=10");
  });

  it("pages through the log", async () => {
    list.mockResolvedValue(page([log(1)], 30));
    const { user } = renderLogs();

    await user.click(await screen.findByRole("button", { name: "Page 2" }));

    expect(lastPushedUrl()).toBe("/audit-log?page=2&perPage=10");
  });

  it("shows the error instead of the table when loading fails", async () => {
    list.mockRejectedValue(new Error("Forbidden"));
    renderLogs();

    expect(await screen.findByRole("alert")).toHaveTextContent("Error: Forbidden");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  describe("accessibility", () => {
    it("labels both filters", () => {
      renderLogs();

      expect(
        screen.getByRole("combobox", { name: "Filter by entity" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("combobox", { name: "Filter by action" }),
      ).toBeInTheDocument();
    });

    it("has no axe violations while loading", async () => {
      list.mockReturnValue(new Promise(() => {}));
      const { container } = renderLogs();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with entries and pagination", async () => {
      list.mockResolvedValue(page([log(1), log(2)], 30));
      const { container } = renderLogs();

      await screen.findByRole("navigation", { name: "pagination" });

      await expectNoA11yViolations(container);
    });

    it("has no axe violations on error", async () => {
      list.mockRejectedValue(new Error("Forbidden"));
      const { container } = renderLogs();

      await screen.findByRole("alert");

      await expectNoA11yViolations(container);
    });
  });
});
