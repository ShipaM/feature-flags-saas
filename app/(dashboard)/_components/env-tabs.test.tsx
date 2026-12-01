import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { ENVIRONMENTS } from "@/shared/constants";
import { EnvTabs } from "./env-tabs";

const renderTabs = (onChange = vi.fn()) => {
  const utils = render(
    <EnvTabs value="dev" envs={ENVIRONMENTS} onChange={onChange} />,
  );

  return { ...utils, onChange };
};

describe("EnvTabs", () => {
  it("renders a tab per environment and selects the current one", () => {
    renderTabs();

    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual([
      ...ENVIRONMENTS,
    ]);
    expect(screen.getByRole("tab", { name: "dev" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("reports the clicked environment", async () => {
    const user = userEvent.setup();
    const { onChange } = renderTabs();

    await user.click(screen.getByRole("tab", { name: "prod" }));

    expect(onChange).toHaveBeenCalledWith("prod");
  });

  it("renders only the given environments", () => {
    render(<EnvTabs value="prod" envs={["prod"]} onChange={vi.fn()} />);

    expect(screen.getAllByRole("tab")).toHaveLength(1);
  });

  describe("accessibility", () => {
    it("groups the tabs in a tablist", () => {
      renderTabs();

      expect(screen.getByRole("tablist")).toBeInTheDocument();
    });

    it("moves between environments with the arrow keys", async () => {
      const user = userEvent.setup();
      const { onChange } = renderTabs();

      await user.tab();

      expect(screen.getByRole("tab", { name: "dev" })).toHaveFocus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: ENVIRONMENTS[1] })).toHaveFocus();
      expect(onChange).toHaveBeenCalledWith(ENVIRONMENTS[1]);
    });

    it("has no axe violations", async () => {
      const { container } = renderTabs();

      await expectNoA11yViolations(container);
    });
  });
});
