import { WORKSPACE_TITLE_LIMIT } from "@liquidation/domain/workspace/constants";
import { LECTURE_MARKDOWN_FILE } from "./constants.ts";
import type { ImportedLectureMarkdown } from "./types.ts";

const LEADING_H1 = /^(?:[ \t]*\r?\n)* {0,3}#[ \t]+([^\r\n]*)(?:\r?\n|$)/u;
const CLOSING_HEADING_MARKERS = /[ \t]#+$/u;

function leadingHeading(source: string) {
  const match = LEADING_H1.exec(source);
  if (!match) return undefined;
  return {
    title: match[1].trimEnd().replace(CLOSING_HEADING_MARKERS, "").trim(),
    end: match[0].length,
  };
}

export function parseLectureMarkdown(
  markdown: string,
  filename?: string,
): ImportedLectureMarkdown {
  const source = markdown.replace(/^\uFEFF/u, "");
  const title =
    leadingHeading(source)?.title ||
    filename?.replace(LECTURE_MARKDOWN_FILE, "").trim() ||
    "";
  return { title: title.slice(0, WORKSPACE_TITLE_LIMIT).trimEnd(), source };
}

export function lectureMarkdownBody(source: string, lectureTitle?: string) {
  const heading = leadingHeading(source);
  return heading && heading.title === lectureTitle
    ? source.slice(heading.end)
    : source;
}
