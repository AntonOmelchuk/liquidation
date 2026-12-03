export const LEARNING_DATE_ORDER = {
  NEWEST: "newest",
  OLDEST: "oldest",
} as const;

export const MARKDOWN_IMPORT_ERROR = {
  FILE_TYPE: "fileType",
  READ: "read",
  EMPTY: "empty",
  TOO_LONG: "tooLong",
} as const;

export const MARKDOWN_FILE = /\.(?:md|markdown)$/iu;
export const MARKDOWN_ACCEPT = ".md,.markdown";
