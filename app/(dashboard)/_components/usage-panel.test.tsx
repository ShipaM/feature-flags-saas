import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { UsagePanel } from "./usage-panel";

const useQuery = vi.fn();

vi.mock("@tanstack/react-query", () => ({ useQuery: () => useQuery() }));
vi.mock("@/lib/trpc/client", () => ({
  useTRPC: () => ({ usage: { summary: { queryOptions: () => ({}) } } }),
}));

const data = {
  plan: "Free",
  limit: 100_000,
  month: "2026-12",
  used: 1_500,
  status: "ok",
  upToDate: true,
  days: [{ day: "2026-12-03", reads: 1_500 }],
  statements: [{ month: "2026-12", reads: 1_500, over: 0 }],
};

beforeEach(() => {
  useQuery.mockReset();
  useQuery.mockReturnValue({ data, isPending: false, isError: false });
});

describe("UsagePanel", () => {
  it("shows the plan, the usage and both tables", () => {
    render(<UsagePanel />);

    expect(screen.getByText("Free")).toBeInTheDocument();
    expect(
      screen.getByText("2026-12: 1,500 of 100,000 flag read requests"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "This month by day" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("table", { name: "Monthly statements" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("warns when the limit is exceeded", () => {
    useQuery.mockReturnValue({
      data: { ...data, status: "exceeded" },
      isPending: false,
      isError: false,
    });
    render(<UsagePanel />);

    expect(screen.getByRole("alert")).toHaveTextContent("limit is exceeded");
  });

  it("shows a load error", () => {
    useQuery.mockReturnValue({ isPending: false, isError: true });
    render(<UsagePanel />);

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load usage");
  });

  it("has no axe violations", async () => {
    const { container } = render(<UsagePanel />);

    await expectNoA11yViolations(container);
  });
});
