import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import ApiKeysPage, { generateMetadata } from "./page";

const getCurrentSession = vi.fn();
const getProject = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("../get-project", () => ({
  getProject: (id: string) => getProject(id),
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  ApiKeysPanel: ({ projectId }: { projectId: number }) => (
    <p>API keys panel of project {projectId}</p>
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
  ({
    params: Promise.resolve({ projectId }),
  }) as PageProps<"/projects/[projectId]/api-keys">;

const session = (role: string) => ({
  user: { id: 1, email: "a@b.co", role, organizationId: 1 },
});

const renderPage = async () => render(await ApiKeysPage(props()));

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
  getProject.mockReset().mockResolvedValue({ id: 7, name: "Web" });
});

describe("generateMetadata", () => {
  it("uses the project name", async () => {
    await expect(generateMetadata(props())).resolves.toEqual({
      title: "API keys · Web",
      description: "API keys of Web",
    });
    expect(getProject).toHaveBeenCalledWith("7");
  });

  it("falls back to a generic title when the project is not found", async () => {
    getProject.mockResolvedValue(null);

    await expect(generateMetadata(props("999"))).resolves.toEqual({
      title: "API keys",
      description: undefined,
    });
  });

  it("does not load the project without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(generateMetadata(props())).resolves.toEqual({
      title: "API keys",
    });
    expect(getProject).not.toHaveBeenCalled();
  });

  it("does not load the project for roles below admin", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await expect(generateMetadata(props())).resolves.toEqual({
      title: "API keys",
    });
    expect(getProject).not.toHaveBeenCalled();
  });
});

describe("ApiKeysPage", () => {
  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(ApiKeysPage(props())).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(getProject).not.toHaveBeenCalled();
  });

  it("returns 404 to roles below admin without loading the project", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await expect(ApiKeysPage(props())).rejects.toThrow("NEXT_NOT_FOUND");
    expect(getProject).not.toHaveBeenCalled();
  });

  it("returns 404 when the project is not found", async () => {
    getProject.mockResolvedValue(null);

    await expect(ApiKeysPage(props("abc"))).rejects.toThrow("NEXT_NOT_FOUND");
    expect(getProject).toHaveBeenCalledWith("abc");
  });

  it("renders the heading and the API keys panel", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "API keys · Web" }),
    ).toBeInTheDocument();
    expect(screen.getByText("API keys panel of project 7")).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
