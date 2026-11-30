import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import OrganizationsPage, { metadata } from "./page";

const getCurrentSession = vi.fn();
const currentOrg = vi.fn();
const listProjects = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("@/lib/trpc/server", () => ({
  caller: {
    organization: { current: () => currentOrg() },
    project: { list: () => listProjects() },
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const renderPage = async () => render(await OrganizationsPage());

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue({
    user: { id: 1, email: "a@b.co", role: "readonly", organizationId: 1 },
  });
  currentOrg.mockReset().mockResolvedValue({
    id: 1,
    name: "Acme Inc",
    createdAt: new Date(2026, 0, 5),
  });
  listProjects.mockReset().mockResolvedValue([{ id: 1 }, { id: 2 }]);
});

describe("OrganizationsPage", () => {
  it("has its own title and description", () => {
    expect(metadata).toEqual({
      title: "Organizations",
      description: "Your organization and its projects",
    });
  });

  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(OrganizationsPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(currentOrg).not.toHaveBeenCalled();
  });

  it("shows the current organization with its project count", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Organizations" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Acme Inc")).toBeInTheDocument();
    expect(
      screen.getByText("Created 05.01.2026 · 2 project(s)"),
    ).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
