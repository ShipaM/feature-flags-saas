import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import DashboardLayout from "./layout";

const getCurrentSession = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  NavLinks: ({ role }: { role: string }) => (
    <nav aria-label="Main">links for {role}</nav>
  ),
  UserMenu: ({ user }: { user: { email: string } }) => <span>{user.email}</span>,
}));

vi.mock("@/components/ui/mode-toggle", () => ({
  ModeToggle: () => <button type="button">Toggle theme</button>,
}));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const props = { children: <main>Page content</main> } as LayoutProps<"/">;

const renderLayout = async () => render(await DashboardLayout(props));

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue({
    user: { id: 1, email: "alice@example.com", role: "admin", organizationId: 1 },
  });
});

describe("DashboardLayout", () => {
  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(DashboardLayout(props)).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("renders navigation for the user's role, the user menu and the page", async () => {
    await renderLayout();

    expect(screen.getByRole("navigation")).toHaveTextContent("links for admin");
    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Toggle theme" })).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveTextContent("Page content");
  });

  describe("accessibility", () => {
    it("puts navigation and the user menu in the banner landmark", async () => {
      await renderLayout();

      const banner = screen.getByRole("banner");

      expect(banner).toContainElement(screen.getByRole("navigation"));
      expect(banner).toContainElement(screen.getByText("alice@example.com"));
      expect(banner).not.toContainElement(screen.getByRole("main"));
    });

    it("has no axe violations", async () => {
      const { container } = await renderLayout();

      await expectNoA11yViolations(container);
    });
  });
});
