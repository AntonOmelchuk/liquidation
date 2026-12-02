export const LEARNING_DATE_ORDER = {
  NEWEST: "newest",
  OLDEST: "oldest",
} as const;

export const LECTURE_IMPORT_ERROR = {
  FILE_TYPE: "fileType",
  READ: "read",
  EMPTY: "empty",
  TOO_LONG: "tooLong",
} as const;

export const LECTURE_MARKDOWN_FILE = /\.(?:md|markdown)$/iu;
export const LECTURE_MARKDOWN_ACCEPT = ".md,.markdown";
