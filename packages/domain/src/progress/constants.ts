export const MARKET_CONDITION = {
  GREEN: "green",
  YELLOW: "yellow",
  RED: "red",
} as const;

export const RISK_ADHERENCE = {
  FOLLOWED: "followed",
  BREACHED: "breached",
} as const;

export const GOAL = {
  MARKET: "market",
  SETUP: "setup",
  RISK: "risk",
  REVIEW: "review",
  MISTAKE: "mistake",
  PLAN: "plan",
  COVERAGE: "coverage",
} as const;
export const GOALS = Object.values(GOAL);
export const GOAL_TARGETS = {
  [GOAL.MARKET]: 85,
  [GOAL.SETUP]: 95,
  [GOAL.RISK]: 100,
  [GOAL.REVIEW]: 100,
  [GOAL.MISTAKE]: 20,
  [GOAL.PLAN]: 100,
  [GOAL.COVERAGE]: 100,
} as const;

export const PROGRESS_PERIOD = { MONTH: "month", YEAR: "year" } as const;
export const PROGRESS_ROUTINE = [
  "plan",
  "examples",
  "journal",
  "practice",
] as const;
export const PROGRESS_STAGES = 12;
export const PROGRESS_TASK_LIMIT = 6;
export const PROGRESS_TITLE_LIMIT = 180;
export const PROGRESS_NOTE_LIMIT = 1500;
export const SETUP_RATINGS = [1, 2, 3, 4, 5] as const;
export const QUALITY_SETUP_RATING = 4;
