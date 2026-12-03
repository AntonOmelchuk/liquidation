import {
  LEARNING_KIND,
  LECTURE_BLOCK,
} from "@liquidation/domain/workspace/constants";
import type {
  LearningEntry,
  LearningKind,
  LectureBlock,
} from "@liquidation/domain/workspace/types";
import { existingScreenshots } from "../../../shared/screenshots/draft.ts";
import type { LearningBlockDraft } from "./types.ts";

export function textDraft(text = ""): LearningBlockDraft {
  return { id: crypto.randomUUID(), type: LECTURE_BLOCK.TEXT, text };
}

export function learningBlocksDraft(
  kind: LearningKind,
  entry?: LearningEntry,
): LearningBlockDraft[] {
  const blocks: LearningBlockDraft[] = (entry?.blocks ?? []).map((block) =>
    block.type === LECTURE_BLOCK.IMAGE
      ? {
          id: block.id,
          type: block.type,
          caption: block.caption,
          images: existingScreenshots(block.screenshotIds),
        }
      : block,
  );
  if (kind === LEARNING_KIND.NOTE) return blocks;
  if (entry?.body) blocks.unshift(textDraft(entry.body));
  return blocks.length ? blocks : [textDraft()];
}

export function learningBlocksToSave(
  drafts: LearningBlockDraft[],
): LectureBlock[] {
  return drafts.flatMap<LectureBlock>((block) => {
    if (block.type !== LECTURE_BLOCK.IMAGE)
      return block.text.trim() ? [block] : [];
    const { images, ...rest } = block;
    return images.length || block.caption.trim()
      ? [{ ...rest, screenshotIds: images.map(({ id }) => id) }]
      : [];
  });
}

export function withoutEmptyTextBlocks(blocks: LearningBlockDraft[]) {
  return blocks.filter(
    (block) => block.type !== LECTURE_BLOCK.TEXT || block.text.trim(),
  );
}
