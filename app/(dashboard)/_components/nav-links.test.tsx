import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import type { Role } from "@/server/auth/roles";
import { NavLinks } from "./nav-links";

const linkNames = () => screen.getAllByRole("link").map((l) => l.textContent);

describe("NavLinks", () => {
  it("shows every link to the owner", () => {
    render(<NavLinks role="owner" />);

    expect(linkNames()).toEqual([
      "Projects",
      "Organizations",
      "Audit log",
      "Settings",
      "Usage",
    ]);
  });

  it("hides billing from an admin", () => {
    render(<NavLinks role="admin" />);

    expect(linkNames()).toEqual([
      "Projects",
      "Organizations",
      "Audit log",
      "Settings",
    ]);
  });

  it.each<Role>(["developer", "readonly"])(
    "hides admin pages from %s",
    (role) => {
      render(<NavLinks role={role} />);

      expect(linkNames()).toEqual(["Projects", "Organizations"]);
    },
  );

  it("points each link at its page", () => {
    render(<NavLinks role="owner" />);

    expect(screen.getByRole("link", { name: "Audit log" })).toHaveAttribute(
      "href",
      "/audit-log",
    );
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  describe("accessibility", () => {
    it("is a navigation landmark", () => {
      render(<NavLinks role="owner" />);

      expect(screen.getByRole("navigation")).toContainElement(
        screen.getByRole("link", { name: "Projects" }),
      );
    });

    it("has no axe violations", async () => {
      const { container } = render(<NavLinks role="owner" />);

      await expectNoA11yViolations(container);
    });
  });
});
