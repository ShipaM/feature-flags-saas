import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { OrganizationCard } from "./organization-card";

const current = vi.fn();

vi.mock("@/lib/trpc/server", () => ({
  caller: { organization: { current: () => current() } },
}));

// Async server component: resolve it first, then render the returned tree
const renderCard = async () => render(await OrganizationCard({}));

beforeEach(() => {
  current.mockReset();
  current.mockResolvedValue({
    id: 1,
    name: "Acme Inc",
    createdAt: new Date(2026, 0, 5),
  });
});

describe("OrganizationCard", () => {
  it("shows the organization name and creation date", async () => {
    await renderCard();

    expect(screen.getByText("Acme Inc")).toBeInTheDocument();
    expect(screen.getByText("Created 05.01.2026")).toBeInTheDocument();
  });

  it("propagates a loading error to the error boundary", async () => {
    current.mockRejectedValue(new Error("db down"));

    await expect(OrganizationCard({})).rejects.toThrow("db down");
  });

  it("has no axe violations", async () => {
    const { container } = await renderCard();

    await expectNoA11yViolations(container);
  });
});
