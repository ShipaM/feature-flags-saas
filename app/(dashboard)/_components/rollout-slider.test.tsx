import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { RolloutSlider } from "./rollout-slider";

const renderSlider = (
  props: Partial<{
    rollout: number;
    disabled: boolean;
    onCommit: (v: number) => Promise<unknown>;
  }> = {},
) => {
  const onCommit = props.onCommit ?? vi.fn().mockResolvedValue(undefined);
  const utils = render(
    <RolloutSlider
      label="Rollout for beta"
      rollout={props.rollout ?? 40}
      disabled={props.disabled ?? false}
      onCommit={onCommit}
    />,
  );

  return { ...utils, onCommit };
};

describe("RolloutSlider", () => {
  it("shows the current rollout", () => {
    renderSlider();

    expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("40%")).toBeInTheDocument();
  });

  it("commits the new value from the keyboard", async () => {
    const user = userEvent.setup();
    const { onCommit } = renderSlider();

    screen.getByRole("slider").focus();
    await user.keyboard("{ArrowRight}");

    expect(onCommit).toHaveBeenCalledWith(41);
  });

  it("keeps the picked value while saving, then shows the server value", async () => {
    const user = userEvent.setup();
    let resolve!: () => void;
    const onCommit = vi.fn(
      () => new Promise<void>((r) => (resolve = r)),
    );
    const { rerender } = renderSlider({ onCommit });

    screen.getByRole("slider").focus();
    await user.keyboard("{ArrowRight}");

    expect(screen.getByText("41%")).toBeInTheDocument();

    rerender(
      <RolloutSlider
        label="Rollout for beta"
        rollout={41}
        disabled={false}
        onCommit={onCommit}
      />,
    );
    resolve();

    await waitFor(() => expect(screen.getByText("41%")).toBeInTheDocument());
  });

  it("falls back to the server value when saving fails", async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn().mockRejectedValue(new Error("nope"));
    renderSlider({ onCommit });

    screen.getByRole("slider").focus();
    await user.keyboard("{ArrowRight}");

    await waitFor(() => expect(screen.getByText("40%")).toBeInTheDocument());
  });

  it("cannot be moved while disabled", () => {
    renderSlider({ disabled: true });

    expect(screen.getByRole("slider")).toHaveAttribute("data-disabled");
  });

  describe("accessibility", () => {
    it("names the slider", () => {
      renderSlider();

      expect(
        screen.getByRole("slider", { name: "Rollout for beta" }),
      ).toBeInTheDocument();
    });

    it("has no axe violations", async () => {
      const { container } = renderSlider();

      await expectNoA11yViolations(container);
    });
  });
});
