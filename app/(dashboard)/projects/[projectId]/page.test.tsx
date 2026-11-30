import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ProjectFlagsPage, { generateMetadata } from "./page";

const getCurrentSession = vi.fn();
const getProject = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("./get-project", () => ({
  getProject: (id: string) => getProject(id),
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  FlagList: ({ projectId }: { projectId: number }) => (
    <p>Flags of project {projectId}</p>
  ),
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const props = (projectId = "7") =>
  ({ params: Promise.resolve({ projectId }) }) as PageProps<"/projects/[projectId]">;

const session = (role: string) => ({
  user: { id: 1, email: "a@b.co", role, organizationId: 1 },
});

const renderPage = async () => render(await ProjectFlagsPage(props()));

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
  getProject.mockReset().mockResolvedValue({ id: 7, name: "Web" });
});

describe("generateMetadata", () => {
  it("uses the project name", async () => {
    await expect(generateMetadata(props())).resolves.toEqual({
      title: "Web",
      description: "Feature flags of Web",
    });
    expect(getProject).toHaveBeenCalledWith("7");
  });

  it("falls back to a generic title when the project is not found", async () => {
    getProject.mockResolvedValue(null);

    await expect(generateMetadata(props("999"))).resolves.toEqual({
      title: "Project",
      description: undefined,
    });
  });

  it("does not load the project without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(generateMetadata(props())).resolves.toEqual({
      title: "Project",
    });
    expect(getProject).not.toHaveBeenCalled();
  });
});

describe("ProjectFlagsPage", () => {
  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(ProjectFlagsPage(props())).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(getProject).not.toHaveBeenCalled();
  });

  it("returns 404 when the project is not found", async () => {
    getProject.mockResolvedValue(null);

    await expect(ProjectFlagsPage(props("abc"))).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(getProject).toHaveBeenCalledWith("abc");
  });

  it("renders the project heading and its flags", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Web" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Flags of project 7")).toBeInTheDocument();
  });

  it("shows the API keys link to admins", async () => {
    await renderPage();

    expect(screen.getByRole("link", { name: "API keys →" })).toHaveAttribute(
      "href",
      "/projects/7/api-keys",
    );
  });

  it("hides the API keys link from lower roles", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await renderPage();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
