import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import SettingsPage, { metadata } from "./page";

const getCurrentSession = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  CardSkeleton: () => <div aria-hidden="true" />,
  OrganizationCard: () => <section aria-label="Organization">Acme Inc</section>,
  MembersTable: () => <section aria-label="Members" />,
  InvitationsPanel: () => <section aria-label="Invitations" />,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const session = (role: string) => ({
  user: { id: 1, email: "a@b.co", role, organizationId: 1 },
});

const renderPage = async () => render(await SettingsPage());

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
});

describe("SettingsPage", () => {
  it("has its own title and description", () => {
    expect(metadata).toEqual({
      title: "Settings",
      description: "Organization settings and members",
    });
  });

  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(SettingsPage()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("returns 404 to roles below admin", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await expect(SettingsPage()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the organization card and the members table", async () => {
    await renderPage();

    const main = screen.getByRole("main");

    expect(
      screen.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeInTheDocument();
    expect(main).toContainElement(
      screen.getByRole("region", { name: "Organization" }),
    );
    expect(main).toContainElement(
      screen.getByRole("region", { name: "Members" }),
    );
  });

  it("shows invitations to the owner only", async () => {
    await renderPage();
    expect(screen.queryByRole("region", { name: "Invitations" })).toBeNull();

    getCurrentSession.mockResolvedValue(session("owner"));
    await renderPage();
    expect(screen.getByRole("region", { name: "Invitations" })).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
