// Tag for multi-line Markdown in the spec, so the text can be indented like the code around it.
// The text must start on the line after the opening backtick.
// Removes the line break after the opening backtick, the common indentation of the literal's
// own lines and the trailing whitespace. Interpolated values are inserted unchanged.
export function md(strings: TemplateStringsArray, ...values: unknown[]): string {
  // The leading "\n" stays for now: it marks the first line's start for the regex below.
  const parts = [...strings];
  parts[parts.length - 1] = parts[parts.length - 1].trimEnd();

  // Indentation of every non-empty line (a line that starts with ${...} counts too).
  const indent = Math.min(
    ...parts
      .join("\0")
      .split("\n")
      .slice(1)
      .filter((line) => line.trim() !== "")
      .map((line) => line.match(/^[ \t]*/)![0].length),
  );
  const strip = new RegExp(`\\n[ \\t]{0,${indent}}`, "g");

  const text = parts.reduce(
    (out, part, i) => out + part.replace(strip, "\n") + (i < values.length ? String(values[i]) : ""),
    "",
  );
  return text.replace(/^\n/, "");
}
