import remarkParse from "remark-parse";
import { unified } from "unified";
import { expect, test } from "vitest";
import { remarkLectureMath } from "../../../../apps/web/src/features/workspace/learning/lecture-markdown-math.ts";

const parser = unified().use(remarkParse).use(remarkLectureMath);

function readMarkdown(source: string) {
  return parser.runSync(parser.parse(source), source);
}

test("recognizes inline math and renders a standalone single-line equation in display mode", () => {
  const source = [
    String.raw`Імовірність $p_W$ і середній виграш $\overline{W}$.`,
    "",
    String.raw`$$ EV = p_W \times \overline{W} - p_L \times \overline{L} $$`,
    "",
    "$$",
    String.raw`EV = 0{,}60 \times 1R - 0{,}40 \times 1R = +0{,}20R`,
    "$$",
  ].join("\n");

  expect(readMarkdown(source).children).toMatchObject([
    {
      type: "paragraph",
      children: [
        { type: "text" },
        { type: "inlineMath", value: "p_W" },
        { type: "text" },
        { type: "inlineMath", value: String.raw`\overline{W}` },
        { type: "text" },
      ],
    },
    {
      type: "paragraph",
      children: [
        {
          type: "inlineMath",
          data: {
            hProperties: { className: ["language-math", "math-display"] },
          },
        },
      ],
    },
    {
      type: "math",
      value: String.raw`EV = 0{,}60 \times 1R - 0{,}40 \times 1R = +0{,}20R`,
    },
  ]);
});

test("keeps quoted prices and code intact when they appear next to inline math", () => {
  const source = [
    "Ризик $40, прибуток $100. Показник $p_W$.",
    "",
    "Літерал `$x$` і формула $2+2=4$.",
    "",
    "```text",
    "$$ x = y $$",
    "```",
  ].join("\n");

  expect(readMarkdown(source).children).toMatchObject([
    {
      type: "paragraph",
      children: [
        { type: "text", value: "Ризик $40, прибуток $100. Показник " },
        { type: "inlineMath", value: "p_W" },
        { type: "text", value: "." },
      ],
    },
    {
      type: "paragraph",
      children: [
        { type: "text" },
        { type: "inlineCode", value: "$x$" },
        { type: "text" },
        { type: "inlineMath", value: "2+2=4" },
        { type: "text" },
      ],
    },
    { type: "code", lang: "text", value: "$$ x = y $$" },
  ]);
});
