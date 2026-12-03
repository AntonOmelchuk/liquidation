import { z } from "zod";
import { screenshotIdsSchema } from "../evidence/screenshots.ts";
import {
  LEARNING_KIND,
  LEARNING_KINDS,
  LEARNING_TOPIC,
  LECTURE_BLOCK,
  LECTURE_BLOCK_LIMIT,
  LECTURE_CAPTION_LIMIT,
  LECTURE_CONTENT_LIMIT,
  WORKSPACE_TEXT_LIMIT,
  WORKSPACE_TITLE_LIMIT,
} from "./constants.ts";
import type { LectureBlock, LectureContentBlock } from "./types.ts";

const text = z.string().trim().max(WORKSPACE_TEXT_LIMIT);
const title = z.string().trim().min(1).max(WORKSPACE_TITLE_LIMIT);
const learningName = z
  .string()
  .trim()
  .overwrite((value) => value.replace(/\s+/g, " "))
  .min(1)
  .max(WORKSPACE_TITLE_LIMIT);

export const lectureBlockSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.uuid(),
    type: z.literal(LECTURE_BLOCK.TEXT),
    text: text.min(1),
  }),
  z.object({
    id: z.uuid(),
    type: z.literal(LECTURE_BLOCK.IMAGE),
    caption: z.string().trim().max(LECTURE_CAPTION_LIMIT),
    screenshotIds: screenshotIdsSchema.min(1),
  }),
  z.object({
    id: z.uuid(),
    type: z.literal(LECTURE_BLOCK.MARKDOWN),
    text: z
      .string()
      .max(LECTURE_CONTENT_LIMIT)
      .refine(
        (source) => Boolean(source.trim()),
        "Markdown must contain text.",
      ),
  }),
]);

export function lectureContentLength(blocks: readonly LectureContentBlock[]) {
  return blocks.reduce(
    (total, block) =>
      total +
      (block.type === LECTURE_BLOCK.IMAGE
        ? block.caption.length
        : block.text.length),
    0,
  );
}

const lectureBlocks = z
  .array(lectureBlockSchema)
  .max(LECTURE_BLOCK_LIMIT)
  .refine(
    (blocks) => lectureContentLength(blocks) <= LECTURE_CONTENT_LIMIT,
    "Lecture content is too long.",
  )
  .refine((blocks) => {
    const ids = blocks.map(({ id }) => id);
    const screenshots = lectureScreenshotIds(blocks);
    return (
      new Set(ids).size === ids.length &&
      new Set(screenshots).size === screenshots.length
    );
  }, "Lecture blocks and images must have distinct IDs.");

export const learningSchema = z
  .object({
    title,
    kind: z.enum(LEARNING_KINDS),
    body: text,
    group: learningName.optional(),
    topic: z.enum(LEARNING_TOPIC).optional(),
    author: learningName.optional(),
    blocks: lectureBlocks.optional(),
    screenshotIds: screenshotIdsSchema.optional(),
    link: z
      .url({ protocol: /^https?$/ })
      .max(2048)
      .optional(),
    completed: z.boolean().default(false),
  })
  .refine(
    ({ kind, group }) => kind === LEARNING_KIND.LESSON || group === undefined,
    "Only lectures have groups.",
  )
  .refine(
    ({ kind, blocks }) =>
      kind === LEARNING_KIND.LESSON ||
      !blocks?.some((block) => block.type !== LECTURE_BLOCK.MARKDOWN),
    "Note content blocks must be Markdown.",
  )
  .refine(
    ({ kind, screenshotIds }) =>
      kind === LEARNING_KIND.NOTE || screenshotIds === undefined,
    "Lecture images belong to content blocks.",
  );

export function lectureScreenshotIds(blocks?: readonly LectureBlock[]) {
  return (
    blocks?.flatMap((block) =>
      block.type === LECTURE_BLOCK.IMAGE ? block.screenshotIds : [],
    ) ?? []
  );
}

export function learningScreenshotIds(
  entry?: Pick<z.infer<typeof learningSchema>, "blocks" | "screenshotIds">,
) {
  return entry?.screenshotIds ?? lectureScreenshotIds(entry?.blocks);
}
