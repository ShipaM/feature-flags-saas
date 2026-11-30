import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ProjectsPage, { metadata } from "./page";

const getCurrentSession = vi.fn();
const listProjects = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("@/lib/trpc/server", () => ({
  caller: { project: { list: () => listProjects() } },
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  ProjectDialog: () => <button type="button">New project</button>,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const session = (role: string) => ({
  user: { id: 1, email: "a@b.co", role, organizationId: 1 },
});

const renderPage = async () => render(await ProjectsPage());

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
  listProjects.mockReset().mockResolvedValue([
    { id: 1, name: "Web" },
    { id: 2, name: "Mobile" },
  ]);
});

describe("ProjectsPage", () => {
  it("has its own title and description", () => {
    expect(metadata).toEqual({
      title: "Projects",
      description: "Projects of your organization",
    });
  });

  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(ProjectsPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(listProjects).not.toHaveBeenCalled();
  });

  it("links every project to its page", async () => {
    await renderPage();

    expect(screen.getByRole("link", { name: "Web" })).toHaveAttribute(
      "href",
      "/projects/1",
    );
    expect(screen.getByRole("link", { name: "Mobile" })).toHaveAttribute(
      "href",
      "/projects/2",
    );
  });

  it("shows an empty state without projects", async () => {
    listProjects.mockResolvedValue([]);

    await renderPage();

    expect(screen.getByText("No projects yet.")).toBeInTheDocument();
  });

  it("shows the create dialog to admins only", async () => {
    await renderPage();
    expect(
      screen.getByRole("button", { name: "New project" }),
    ).toBeInTheDocument();
  });

  it("hides the create dialog from lower roles", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await renderPage();

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
