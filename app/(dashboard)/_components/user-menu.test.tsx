import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { UserMenu } from "./user-menu";

// The sign-out server action is not run here, only the markup is checked
vi.mock("@/server/auth/config", () => ({ auth: { api: { signOut: vi.fn() } } }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const user = {
  id: 1,
  email: "alice@example.com",
  role: "admin" as const,
  organizationId: 1,
};

describe("UserMenu", () => {
  it("shows the user's email and role", () => {
    render(<UserMenu user={user} />);

    expect(screen.getByText("alice@example.com")).toBeInTheDocument();
    expect(screen.getByText("admin")).toBeInTheDocument();
  });

  it("logs out through a form submit", () => {
    render(<UserMenu user={user} />);

    const button = screen.getByRole("button", { name: "Log out" });

    expect(button).toHaveAttribute("type", "submit");
    expect(button.closest("form")).not.toBeNull();
  });

  describe("accessibility", () => {
    it("hides the decorative icon from assistive tech", () => {
      render(<UserMenu user={user} />);

      const icon = screen
        .getByRole("button", { name: "Log out" })
        .querySelector("svg");

      expect(icon).toHaveAttribute("aria-hidden", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<UserMenu user={user} />);

      await expectNoA11yViolations(container);
    });
  });
});
