import { z } from "zod";
import { screenshotIdsSchema } from "../evidence/screenshots.ts";
import { playbookReferenceSchema } from "../playbooks/playbook.ts";
import { TRADE_SIDE } from "../trades/constants.ts";
import { tradeInput } from "../trades/trade.ts";
import {
  MAX_PLAN_ANALYSIS_BLOCKS,
  PLAN_ACTION,
  PLAN_NARRATIVES,
  PLAN_TEXT_LIMIT,
} from "./constants.ts";
import {
  planAnalysisBlockSchema,
  planEventSchema,
  planNoteSchema,
} from "./plan-evidence.ts";
import { planReviewSchema } from "./plan-review.ts";

export { missedOutcomeSchema, planReviewSchema } from "./plan-review.ts";

const price = z.number().optional();
export const planSetupSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    symbol: tradeInput.shape.symbol,
    direction: tradeInput.shape.direction,
    entryCondition: z.string().trim().min(1).max(PLAN_TEXT_LIMIT),
    entry: price,
    stop: price,
    target: price,
    startsOn: z.iso.date().optional(),
    endsOn: z.iso.date().optional(),
    narrative: z.enum(PLAN_NARRATIVES).optional(),
    avoid: z.string().trim().max(PLAN_TEXT_LIMIT).optional(),
    forecastCriteria: z.string().trim().max(PLAN_TEXT_LIMIT).optional(),
    playbook: playbookReferenceSchema.optional(),
    analysis: z
      .array(planAnalysisBlockSchema)
      .max(MAX_PLAN_ANALYSIS_BLOCKS)
      .optional(),
    screenshotIds: screenshotIdsSchema.optional(),
  })
  .refine(
    ({ direction, entry, stop, target }) => {
      const before =
        direction === TRADE_SIDE.LONG
          ? (a: number, b: number) => a < b
          : (a: number, b: number) => a > b;
      return (
        (stop === undefined || entry === undefined || before(stop, entry)) &&
        (entry === undefined ||
          target === undefined ||
          before(entry, target)) &&
        (stop === undefined || target === undefined || before(stop, target))
      );
    },
    {
      path: ["entry"],
      message: "Entry, stop and target must match the plan direction.",
    },
  )
  .refine(
    ({ startsOn, endsOn }) =>
      !endsOn || Boolean(startsOn && endsOn >= startsOn),
    {
      path: ["endsOn"],
      message: "The end date must be on or after the start date.",
    },
  )
  .refine(
    ({ analysis }) =>
      !analysis ||
      new Set(analysis.map(({ id }) => id)).size === analysis.length,
    {
      path: ["analysis"],
      message: "Analysis blocks must have distinct IDs.",
    },
  );

const planIdentity = {
  id: z.uuid(),
  revision: z.number().int().positive(),
};

export const planSchema = z.object({
  ...planIdentity,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  setup: planSetupSchema,
  originalSetup: planSetupSchema.optional(),
  review: planReviewSchema,
  recap: planNoteSchema.optional(),
  events: z.array(planEventSchema).optional(),
});

export const planTradeChangeSchema = z.object({
  id: z.uuid(),
  previousPlanId: z.uuid().nullable(),
  attached: z.boolean(),
});
const tradeChanges = z
  .array(planTradeChangeSchema)
  .refine(
    (changes) => new Set(changes.map(({ id }) => id)).size === changes.length,
  )
  .optional();

export const planCommand = z.discriminatedUnion("action", [
  z.object({
    action: z.literal(PLAN_ACTION.CREATE),
    id: z.uuid(),
    setup: planSetupSchema,
    review: planReviewSchema.optional(),
    tradeChanges,
  }),
  z.object({
    action: z.literal(PLAN_ACTION.EDIT),
    ...planIdentity,
    setup: planSetupSchema,
    review: planReviewSchema,
    recap: planNoteSchema.nullish(),
    tradeChanges,
  }),
  z.object({
    action: z.literal(PLAN_ACTION.ADD_UPDATE),
    ...planIdentity,
    eventId: z.uuid(),
    note: planNoteSchema,
  }),
  z.object({
    action: z.literal(PLAN_ACTION.EDIT_UPDATE),
    ...planIdentity,
    eventId: z.uuid(),
    note: planNoteSchema,
  }),
  z.object({
    action: z.literal(PLAN_ACTION.VOID),
    ...planIdentity,
    reason: z.string().trim().min(1).max(4000),
  }),
  z.object({ action: z.literal(PLAN_ACTION.RESTORE), ...planIdentity }),
]);
