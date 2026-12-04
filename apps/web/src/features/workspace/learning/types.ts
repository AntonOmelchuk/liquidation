import type { LECTURE_BLOCK } from "@liquidation/domain/workspace/constants";
import type {
  LearningEntry,
  LearningKind,
  LearningTopic,
  LectureBlock,
} from "@liquidation/domain/workspace/types";
import type { PAGE_VIEW } from "../../../app/constants.ts";
import type { ScreenshotDraft } from "../../../shared/screenshots/types.ts";
import type {
  LEARNING_DATE_ORDER,
  MARKDOWN_IMPORT_ERROR,
} from "./constants.ts";

export type LearningTopicLabels = Record<LearningTopic, string>;

export type LearningNameOption = { key: string; label: string };

export type LearningListFilters = {
  search: string;
  topic?: string;
  author?: string;
  sort: (typeof LEARNING_DATE_ORDER)[keyof typeof LEARNING_DATE_ORDER];
};

export type LearningPageProps = {
  kind: LearningKind;
  view:
    | typeof PAGE_VIEW.LIST
    | typeof PAGE_VIEW.NEW
    | typeof PAGE_VIEW.DETAILS
    | typeof PAGE_VIEW.EDIT;
  id?: string;
};

export type LearningEditorProps = {
  kind: LearningKind;
  entry?: LearningEntry;
  groups: LearningNameOption[];
  authors: LearningNameOption[];
};

export type LearningBlockDraft =
  | Extract<LectureBlock, { text: string }>
  | (Omit<
      Extract<LectureBlock, { type: typeof LECTURE_BLOCK.IMAGE }>,
      "screenshotIds"
    > & { images: ScreenshotDraft[] });

export type LearningBlocksProps = {
  kind: LearningKind;
  blocks: LearningBlockDraft[];
  onChange: (
    update: (blocks: LearningBlockDraft[]) => LearningBlockDraft[],
  ) => void;
  disabled: boolean;
};

export type ImportedMarkdown = { title: string; source: string };

export type MarkdownImportError =
  (typeof MARKDOWN_IMPORT_ERROR)[keyof typeof MARKDOWN_IMPORT_ERROR];

export type MarkdownImportProps = {
  addLabel: string;
  remainingCharacters: number;
  full: boolean;
  reading: boolean;
  onReadingChange: (reading: boolean) => void;
  onImport: (document: ImportedMarkdown) => void;
};

export type MarkdownBlockEditorProps = {
  source: string;
  label: string;
  onChange: (source: string) => void;
};
