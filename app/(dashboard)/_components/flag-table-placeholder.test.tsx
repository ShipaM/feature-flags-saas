import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { FLAGS_PER_PAGE } from "../_constants";
import { FlagTablePlaceholder } from "./flag-table-placeholder";

const searchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => searchParams.current,
}));

beforeEach(() => {
  searchParams.current = new URLSearchParams();
});

const rows = () => screen.getAllByRole("row", { hidden: true });

describe("FlagTablePlaceholder", () => {
  it("shows the default page size", () => {
    render(<FlagTablePlaceholder canEdit={false} />);

    expect(rows()).toHaveLength(FLAGS_PER_PAGE.fallback);
  });

  it("matches ?perPage", () => {
    searchParams.current = new URLSearchParams("perPage=4");
    render(<FlagTablePlaceholder canEdit={false} />);

    expect(rows()).toHaveLength(4);
  });

  it("adds the actions column for editors", () => {
    const { rerender } = render(<FlagTablePlaceholder canEdit={false} />);

    expect(rows()[0].children).toHaveLength(5);

    rerender(<FlagTablePlaceholder canEdit />);

    expect(rows()[0].children).toHaveLength(6);
  });

  describe("accessibility", () => {
    it("marks the table busy", () => {
      render(<FlagTablePlaceholder canEdit />);

      expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<FlagTablePlaceholder canEdit />);

      await expectNoA11yViolations(container);
    });
  });
});
