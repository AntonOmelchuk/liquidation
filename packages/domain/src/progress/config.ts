import { z } from "zod";
import { TRADE_TAG_LIMITS } from "../trades/constants.ts";
import { riskPercentSchema } from "../trades/financials.ts";
import { TASK_TEXT_LIMIT } from "../workspace/constants.ts";
import {
  GOALS,
  GOAL_TARGETS,
  PROGRESS_NOTE_LIMIT,
  PROGRESS_ROUTINE,
  PROGRESS_STAGES,
  PROGRESS_TASK_LIMIT,
  PROGRESS_TITLE_LIMIT,
} from "./constants.ts";

const target = z.object({
  enabled: z.boolean(),
  target: z.number().int().min(1).max(100),
});

export const progressGoalsSchema = z.record(z.enum(GOALS), target);
const title = z.string().trim().min(1).max(PROGRESS_TITLE_LIMIT);
const milestone = z.object({
  focus: title,
  outcome: z.string().trim().min(1).max(PROGRESS_NOTE_LIMIT),
  tasks: z
    .array(z.object({ text: title, done: z.boolean() }))
    .min(1)
    .max(PROGRESS_TASK_LIMIT),
  evidence: z.string().trim().max(PROGRESS_NOTE_LIMIT),
  href: z
    .string()
    .trim()
    .max(240)
    .regex(/^#[a-z0-9]+(?:[a-z0-9/-]*[a-z0-9])?$/u)
    .optional(),
});

export const progressInputSchema = z.object({
  start: z.iso.date().refine((day) => day.endsWith("-01")),
  goals: progressGoalsSchema,
  riskLimit: riskPercentSchema.optional(),
  mistake: z.string().trim().min(1).max(TRADE_TAG_LIMITS.mistake).optional(),
  milestones: z.array(milestone).length(PROGRESS_STAGES),
  routine: z.record(
    z.enum(PROGRESS_ROUTINE),
    z.string().trim().max(TASK_TEXT_LIMIT),
  ),
});

export const progressSchema = progressInputSchema.extend({
  revision: z.number().int().positive(),
});

export function defaultProgressGoals() {
  return progressGoalsSchema.parse(
    Object.fromEntries(
      GOALS.map((goal) => [
        goal,
        {
          enabled: true,
          target: GOAL_TARGETS[goal],
        },
      ]),
    ),
  );
}
