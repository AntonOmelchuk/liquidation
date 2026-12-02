import { expect, test } from "vitest";
import {
  lectureMarkdownBody,
  parseLectureMarkdown,
} from "../../../../apps/web/src/features/workspace/learning/lecture-markdown-source.ts";

test("suggests the leading heading and keeps Markdown whitespace and blocks", () => {
  const source =
    "\r\n# Торговий план ###\r\n\r\n- First\r\n  - Nested\r\n" +
    "\r\nHard break  \r\nAnother line\r\n";
  const imported = parseLectureMarkdown("\uFEFF" + source, "lecture.md");
  expect(imported).toEqual({ title: "Торговий план", source });
  expect(lectureMarkdownBody(imported.source, imported.title)).toBe(
    source.slice(source.indexOf("\r\n- First")),
  );
  expect(lectureMarkdownBody(imported.source, "My title")).toBe(source);
});

test("uses the filename only when there is no leading Markdown heading", () => {
  const source = "    # Code example\n\n# An internal heading";
  expect(parseLectureMarkdown(source, "  Risk notes.MARKDOWN")).toEqual({
    title: "Risk notes",
    source,
  });
  expect(parseLectureMarkdown(source)).toEqual({ title: "", source });
});
