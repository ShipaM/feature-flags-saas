import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Role } from "@/server/auth/roles";
import { usePermissions } from "@/shared/hooks";
import { expectNoA11yViolations } from "@/tests/axe";
import type { Flag } from "../_types";
import { FlagList } from "./flag-list";

const list = vi.fn();

// Same query key shape as tRPC: placeholderData reads queryKey[1].input
vi.mock("@/lib/trpc/client", () => ({
  useTRPC: () => ({
    flag: {
      list: {
        queryOptions: (input: Record<string, unknown>) => ({
          queryKey: [["flag", "list"], { input, type: "query" }],
          queryFn: () => list(input),
        }),
      },
    },
  }),
}));

vi.mock("@/shared/hooks", () => ({ usePermissions: vi.fn() }));

// Rows and the create dialog talk to tRPC; they have their own tests
vi.mock("../_hooks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../_hooks")>()),
  useFlagMutations: () => {
    const idle = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
    return { setEnabled: idle, setRollout: idle, remove: idle };
  },
}));
vi.mock("./flag-form", () => ({ FlagForm: () => <form aria-label="Flag form" /> }));
// The copy dialog talks to tRPC; it has its own tests
vi.mock("./flag-copy-dialog", () => ({ FlagCopyDialog: () => null }));

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  usePathname: () => "/projects/7",
  useSearchParams: () => searchParams.current,
}));

const permissions = (role: Role | undefined, error: Error | null = null) =>
  ({
    role,
    canEdit: role === "admin" || role === "owner",
    isReadonly: role === "readonly",
    isReady: role !== undefined,
    error,
  }) as ReturnType<typeof usePermissions>;

const flag = (id: number, key: string): Flag => ({
  id,
  projectId: 7,
  key,
  description: null,
  enabled: false,
  rollout: 0,
  environment: "dev",
  createdAt: new Date(2026, 0, 5),
  updatedAt: new Date(2026, 0, 5),
});

// null = role not loaded yet (undefined would pick the default)
const renderList = (role: Role | null = "admin", query = "") => {
  vi.mocked(usePermissions).mockReturnValue(permissions(role ?? undefined));
  searchParams.current = new URLSearchParams(query);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const utils = render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <FlagList projectId={7} />
      </TooltipProvider>
    </QueryClientProvider>,
  );

  return { ...utils, user: userEvent.setup() };
};

const pushedParams = () =>
  Object.fromEntries(
    new URL(
      String(vi.mocked(window.history.pushState).mock.lastCall?.[2]),
      "http://x",
    ).searchParams,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window.history, "pushState").mockImplementation(() => {});
  vi.spyOn(window.history, "replaceState").mockImplementation(() => {});
  list.mockResolvedValue({ items: [flag(1, "beta"), flag(2, "checkout")], total: 2 });
});

describe("FlagList", () => {
  it("shows a skeleton and does not load until the role is known", () => {
    renderList(null);

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it("loads the dev flags of the project by default", async () => {
    renderList();

    expect(await screen.findByRole("rowheader", { name: "beta" })).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith({
      projectId: 7,
      environment: "dev",
      page: 1,
      perPage: 10,
    });
  });

  it("reads the environment and paging from the URL", async () => {
    renderList("admin", "env=staging&page=2&perPage=5");

    await screen.findByRole("rowheader", { name: "beta" });

    expect(list).toHaveBeenCalledWith({
      projectId: 7,
      environment: "staging",
      page: 2,
      perPage: 5,
    });
    expect(screen.getByRole("tab", { name: "staging" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("switches environment and goes back to page 1", async () => {
    const { user } = renderList("admin", "page=3");

    await user.click(screen.getByRole("tab", { name: "prod" }));

    expect(pushedParams()).toEqual({ env: "prod", page: "1", perPage: "10" });
  });

  it("writes the resolved defaults into the URL", async () => {
    renderList();

    await waitFor(() =>
      expect(window.history.replaceState).toHaveBeenCalledWith(
        null,
        "",
        "/projects/7?env=dev&page=1&perPage=10",
      ),
    );
  });

  it("keeps read-only users on prod", async () => {
    renderList("readonly", "env=dev");

    await screen.findByRole("rowheader", { name: "beta" });

    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ environment: "prod" }),
    );
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["prod"]);
  });

  it("offers a New flag button only to editors", async () => {
    const { unmount } = renderList("developer");

    await screen.findByRole("rowheader", { name: "beta" });
    expect(screen.queryByRole("button", { name: "New flag" })).not.toBeInTheDocument();

    unmount();
    renderList("admin");

    expect(screen.getByRole("button", { name: "New flag" })).toBeInTheDocument();
  });

  it("shows the error when the flags cannot be loaded", async () => {
    list.mockRejectedValue(new Error("Project not found"));
    renderList();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Error: Project not found",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the error when the role cannot be loaded", () => {
    vi.mocked(usePermissions).mockReturnValue(
      permissions(undefined, new Error("Unauthorized")),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <FlagList projectId={7} />
      </QueryClientProvider>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Error: Unauthorized");
  });

  describe("accessibility", () => {
    it("has no axe violations while loading", async () => {
      list.mockReturnValue(new Promise(() => {}));
      const { container } = renderList();

      await expectNoA11yViolations(container);
    });

    it("has no axe violations with flags for an editor", async () => {
      const { container } = renderList("admin");

      await screen.findByRole("rowheader", { name: "beta" });

      await expectNoA11yViolations(container);
    });

    it("has no axe violations for a read-only user", async () => {
      const { container } = renderList("readonly");

      await screen.findByRole("rowheader", { name: "beta" });

      await expectNoA11yViolations(container);
    });

    it("has no axe violations on error", async () => {
      list.mockRejectedValue(new Error("Project not found"));
      const { container } = renderList();

      await screen.findByRole("alert");

      await expectNoA11yViolations(container);
    });
  });
});
