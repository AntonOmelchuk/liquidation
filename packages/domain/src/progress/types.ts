import type { z } from "zod";
import type { Journal } from "../journal/types.ts";
import type { Position, Trade } from "../trades/types.ts";
import type { progressInputSchema, progressSchema } from "./config.ts";
import type { GOAL, MARKET_CONDITION, PROGRESS_PERIOD } from "./constants.ts";

export type Progress = z.infer<typeof progressSchema>;
export type ProgressInput = z.infer<typeof progressInputSchema>;
export type ProgressMilestone = Progress["milestones"][number];
export type ProgressGoals = Progress["goals"];
export type ProgressGoal = (typeof GOAL)[keyof typeof GOAL];
export type ProgressPeriod =
  (typeof PROGRESS_PERIOD)[keyof typeof PROGRESS_PERIOD];
export type MarketCondition =
  (typeof MARKET_CONDITION)[keyof typeof MARKET_CONDITION];
export type ProgressEntry = Trade | Position;
export type ProgressSource = Pick<
  Journal,
  "trades" | "positions" | "plans" | "trash" | "workspace"
>;

export type ProgressRecord = {
  id: string;
  day: string;
  symbol: string;
  open: boolean;
  met: boolean | null;
};

export type ProgressMetric = {
  goal: ProgressGoal;
  target: number;
  met: number;
  assessed: number;
  total: number;
  value: number | null;
  score: number | null;
  records: ProgressRecord[];
};
