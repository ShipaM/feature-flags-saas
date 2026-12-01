import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { TablePagination } from "./table-pagination";

const renderPagination = (page: number, pageCount: number) => {
  const onChange = vi.fn();
  const utils = render(
    <TablePagination page={page} pageCount={pageCount} onChange={onChange} />,
  );

  return { ...utils, onChange };
};

// Page buttons and gaps in order, e.g. [1, "…", 4, 5, 6, "…", 10]
const items = () =>
  screen.getAllByRole("listitem").slice(1, -1).map((li) => {
    const button = li.querySelector("button");
    return button ? Number(button.textContent) : "…";
  });

describe("TablePagination", () => {
  it("renders nothing for a single page", () => {
    const { container } = renderPagination(1, 1);

    expect(container).toBeEmptyDOMElement();
  });

  it("shows every page when there are only a few", () => {
    renderPagination(3, 5);

    expect(items()).toEqual([1, 2, 3, 4, 5]);
  });

  it("collapses distant pages into gaps", () => {
    renderPagination(5, 10);

    expect(items()).toEqual([1, "…", 4, 5, 6, "…", 10]);
  });

  it("shows a single hidden page instead of a gap", () => {
    renderPagination(4, 10);

    // page 2 would be the only page in the gap, so it is shown
    expect(items()).toEqual([1, 2, 3, 4, 5, "…", 10]);
  });

  it("goes to the clicked, previous and next page", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPagination(3, 5);

    await user.click(screen.getByRole("button", { name: "Page 5" }));
    await user.click(screen.getByRole("button", { name: "Go to previous page" }));
    await user.click(screen.getByRole("button", { name: "Go to next page" }));

    expect(onChange.mock.calls).toEqual([[5], [2], [4]]);
  });

  it("disables Previous on the first page and Next on the last", () => {
    const { rerender } = renderPagination(1, 3);

    expect(
      screen.getByRole("button", { name: "Go to previous page" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeEnabled();

    rerender(<TablePagination page={3} pageCount={3} onChange={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "Go to previous page" }),
    ).toBeEnabled();
    expect(screen.getByRole("button", { name: "Go to next page" })).toBeDisabled();
  });

  describe("accessibility", () => {
    it("is a navigation landmark named pagination", () => {
      renderPagination(1, 3);

      expect(
        screen.getByRole("navigation", { name: "pagination" }),
      ).toBeInTheDocument();
    });

    it("marks only the current page with aria-current", () => {
      renderPagination(2, 3);

      expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(screen.getByRole("button", { name: "Page 1" })).not.toHaveAttribute(
        "aria-current",
      );
    });

    it("has no axe violations", async () => {
      const { container } = renderPagination(5, 10);

      await expectNoA11yViolations(container);
    });
  });
});
