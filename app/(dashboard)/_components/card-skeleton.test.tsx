import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { expectNoA11yViolations } from "@/tests/axe";
import { CardSkeleton } from "./card-skeleton";

const skeletons = (container: HTMLElement) =>
  container.querySelectorAll('[data-slot="skeleton"]');

describe("CardSkeleton", () => {
  it("shows only a title line by default", () => {
    const { container } = render(<CardSkeleton />);

    expect(skeletons(container)).toHaveLength(1);
  });

  it("adds a content line when asked", () => {
    const { container } = render(<CardSkeleton withContent />);

    expect(skeletons(container)).toHaveLength(2);
  });

  describe("accessibility", () => {
    it("is hidden from assistive tech", () => {
      const { container } = render(<CardSkeleton withContent />);

      expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    });

    it("has no axe violations", async () => {
      const { container } = render(<CardSkeleton withContent />);

      await expectNoA11yViolations(container);
    });
  });
});
