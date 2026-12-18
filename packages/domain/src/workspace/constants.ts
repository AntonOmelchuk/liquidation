export const PERIOD = {
  DAY: "day",
  WEEK: "week",
  MONTH: "month",
  QUARTER: "quarter",
} as const;
export const PERIODS = Object.values(PERIOD);
export const PREPARATION_PERIODS = [PERIOD.DAY, PERIOD.WEEK] as const;

export const REVIEW_BREAK_REASON = {
  SICKNESS: "sickness",
  VACATION: "vacation",
  OTHER: "other",
} as const;

export const WORKSPACE_RECORD = {
  PREPARATION: "preparation",
  REPORT: "report",
  REVIEW_BREAK: "review-break",
  LEARNING: "learning",
  HIGHLIGHT: "highlight",
  THOUGHT: "thought",
  WATCHLIST: "watchlist",
  MISSED: "missed",
  MARKET_REVIEW: "market-review",
  SESSION_ANALYSIS: "session-analysis",
  PROGRESS: "progress",
} as const;
export const WATCH_OUTCOME = {
  PENDING: "pending",
  NONE: "none",
  OBSERVED: "observed",
  TRADED: "traded",
  MISSED: "missed",
} as const;
export const WATCH_OUTCOMES = Object.values(WATCH_OUTCOME);
export const WATCH_PRIORITY = {
  HIGH: "high",
  MEDIUM: "medium",
  LOW: "low",
} as const;
export const WATCH_PRIORITIES = [
  WATCH_PRIORITY.HIGH,
  WATCH_PRIORITY.MEDIUM,
  WATCH_PRIORITY.LOW,
] as const;
export const WATCHLIST_LIMIT = 32;
export const MISSED_REASON = {
  FEAR: "fear",
  DISTRACTION: "distraction",
  TIMING: "timing",
  HESITATION: "hesitation",
  EXECUTION: "execution",
  OTHER: "other",
  WORKED_AFTER_BE: "worked-after-be",
  BE_SAVED_STOP: "be-saved-stop",
} as const;
export const MISSED_REASONS = Object.values(MISSED_REASON);
export const BREAKEVEN_REVIEW_REASONS = [
  MISSED_REASON.WORKED_AFTER_BE,
  MISSED_REASON.BE_SAVED_STOP,
] as const;
export const LEARNING_KIND = { LESSON: "lesson", NOTE: "note" } as const;
export const LEARNING_KINDS = Object.values(LEARNING_KIND);
export const HIGHLIGHT_TYPE = {
  REVERSAL: "reversal",
  CONTINUATION: "continuation",
} as const;
export const LEARNING_TOPIC = {
  PSYCHOLOGY: "psychology",
  RISK_MANAGEMENT: "risk-management",
  TRADING_STRATEGY: "trading-strategy",
  PRICE_ACTION: "price-action",
  PRICE_BEHAVIOR: "price-behavior",
  TRADE_EXECUTION: "trade-execution",
  BACKTESTING: "backtesting",
  MACROECONOMICS: "macroeconomics",
  GENERAL: "general",
} as const;
export const LECTURE_BLOCK = {
  TEXT: "text",
  IMAGE: "image",
  MARKDOWN: "markdown",
} as const;
export const LECTURE_BLOCK_LIMIT = 40;
export const LECTURE_CAPTION_LIMIT = 240;
export const PREPARATION_FIELDS = ["outlook", "news", "watch"] as const;
export const REPORT_FIELDS = [
  "focus",
  "process",
  "learned",
  "errors",
  "best",
  "overview",
  "missed",
  "lesson",
  "next",
] as const;
export const REPORT_GRADES = ["A", "B", "C", "D", "F"] as const;
export const REPORT_PROGRESS_MAX = 10;
export const WORKSPACE_TEXT_LIMIT = 4000;
export const LECTURE_CONTENT_LIMIT = LECTURE_BLOCK_LIMIT * WORKSPACE_TEXT_LIMIT;
// A daily thought and the existing outlook can both be present on older dates.
export const PREPARATION_OUTLOOK_LIMIT = WORKSPACE_TEXT_LIMIT * 2 + 2;
export const WORKSPACE_TITLE_LIMIT = 120;
export const TASK_TEXT_LIMIT = 240;
export const TASK_LIMIT = 32;
export const ASSESSMENT_LIMIT = 180;
export const TRADE_REVIEW_BLOCK_SIZE = 20;
export const WEEK_LENGTH = 7;
export const QUARTER_MONTHS = 3;
