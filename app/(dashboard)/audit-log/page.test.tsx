import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import AuditLogPage, { metadata } from "./page";

const getCurrentSession = vi.fn();

vi.mock("@/server/auth/session", () => ({
  getCurrentSession: () => getCurrentSession(),
}));

vi.mock("@/app/(dashboard)/_components", () => ({
  AuditLogs: () => <p>Audit entries</p>,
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

const renderPage = async () => render(await AuditLogPage());

beforeEach(() => {
  getCurrentSession.mockReset().mockResolvedValue(session("admin"));
});

describe("AuditLogPage", () => {
  it("has its own title and description", () => {
    expect(metadata).toEqual({
      title: "Audit log",
      description: "History of changes in your organization",
    });
  });

  it("redirects to /login without a session", async () => {
    getCurrentSession.mockResolvedValue(null);

    await expect(AuditLogPage()).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("returns 404 to roles below admin", async () => {
    getCurrentSession.mockResolvedValue(session("developer"));

    await expect(AuditLogPage()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("renders the heading and the audit logs", async () => {
    await renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Audit log" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Audit entries")).toBeInTheDocument();
  });

  it("has no axe violations", async () => {
    const { container } = await renderPage();

    await expectNoA11yViolations(container);
  });
});
