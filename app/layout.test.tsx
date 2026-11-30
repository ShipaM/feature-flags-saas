import { describe, expect, it, vi } from "vitest";
import { metadata } from "./layout";

// next/font only works inside the Next.js compiler
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "font" });
  return { Geist: font, Geist_Mono: font, Roboto: font };
});

describe("RootLayout metadata", () => {
  it("adds the app name to page titles and falls back to it", () => {
    expect(metadata.title).toEqual({
      template: "%s | Feature Flags Saas",
      default: "Feature Flags Saas",
    });
  });
});
