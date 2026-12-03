export const PLAN_STATUS = {
  WAITING: "waiting",
  IN_PROGRESS: "in-progress",
  ACTIVATED: "activated",
  NOT_ACTIVATED: "not-activated",
  UNDETERMINED: "undetermined",
  WORKED: "worked",
  WORKED_WITHOUT_ENTRY: "worked-without-entry",
  FAILED: "failed",
  MISSED: "missed",
} as const;
export const PLAN_STATUSES = Object.values(PLAN_STATUS);
export const PLAN_ASSESSED_STATUSES = [
  PLAN_STATUS.ACTIVATED,
  PLAN_STATUS.NOT_ACTIVATED,
  PLAN_STATUS.UNDETERMINED,
] as const;
export const PLAN_REVIEW_STATUSES = [
  PLAN_STATUS.WAITING,
  PLAN_STATUS.IN_PROGRESS,
  ...PLAN_ASSESSED_STATUSES,
] as const;
export const PLAN_OPPORTUNITY_STATUSES = [
  PLAN_STATUS.MISSED,
  PLAN_STATUS.WORKED_WITHOUT_ENTRY,
] as const;

export const PLAN_ACTIVATION_REASON = {
  NO_TRIGGER: "no-trigger",
  INVALIDATED: "invalidated",
  FILTERED: "filtered",
  OTHER: "other",
} as const;
export const PLAN_SCENARIO_RESULT = {
  WIN: "win",
  LOSS: "loss",
  BREAKEVEN: "breakeven",
} as const;
export const PLAN_FORECAST = {
  CONFIRMED: "confirmed",
  REFUTED: "refuted",
  WRONG_DIRECTION: "wrong-direction",
} as const;
export const PLAN_EXECUTION = {
  FOLLOWED: "followed",
  MISSED: "missed",
  DEVIATED: "deviated",
} as const;
export const PLAN_TEXT_LIMIT = 4000;

export const PLAN_NARRATIVE = {
  BULLISH: "bullish",
  BEARISH: "bearish",
  NEUTRAL: "neutral",
  NO_TRADE: "no-trade",
} as const;
export const PLAN_NARRATIVES = Object.values(PLAN_NARRATIVE);

export const PLAN_EVENT = {
  UPDATE: "update",
  VOID: "void",
  RESTORE: "restore",
} as const;
export const PLAN_ACTION = {
  CREATE: "create",
  EDIT: "edit",
  ADD_UPDATE: "add-update",
  EDIT_UPDATE: "edit-update",
  VOID: PLAN_EVENT.VOID,
  RESTORE: PLAN_EVENT.RESTORE,
} as const;

export const PLAN_PERIOD = { CURRENT: "current", PAST: "past" } as const;
export const MAX_PLAN_ANALYSIS_BLOCKS = 16;
