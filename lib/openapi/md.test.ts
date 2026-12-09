import { describe, expect, it } from "vitest";
import { md } from "./md";

describe("md", () => {
  it("removes the common indentation, the first line break and the trailing whitespace", () => {
    const text = md`
      # Title

      Text
        - nested stays indented
    `;
    expect(text).toBe("# Title\n\nText\n  - nested stays indented");
  });

  it("inserts multi-line values unchanged", () => {
    const code = "a {\n  b\n}";
    const text = md`
      \`\`\`
      ${code}
      \`\`\`
    `;
    expect(text).toBe("```\na {\n  b\n}\n```");
  });
});
