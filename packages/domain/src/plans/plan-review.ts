import { z } from "zod";
import { tradeInput } from "../trades/trade.ts";
import {
  PLAN_ACTIVATION_REASON,
  PLAN_ASSESSED_STATUSES,
  PLAN_EXECUTION,
  PLAN_FORECAST,
  PLAN_OPPORTUNITY_STATUSES,
  PLAN_REVIEW_STATUSES,
  PLAN_SCENARIO_RESULT,
  PLAN_STATUS,
  PLAN_TEXT_LIMIT,
} from "./constants.ts";
import type { PlanReview, StructuredPlanReview } from "./types.ts";

const risk = tradeInput.shape.risk.unwrap();
const rMultiple = z
  .number()
  .gte(-Number.MAX_SAFE_INTEGER)
  .lte(Number.MAX_SAFE_INTEGER);

function safeEstimate({ netR, risk }: { netR?: number; risk?: number }) {
  return (
    risk === undefined ||
    (netR !== undefined &&
      Number.isSafeInteger(Math.round(Math.abs(netR) * Math.round(risk * 100))))
  );
}

export const missedOutcomeSchema = z
  .object({
    closedAt: z.iso.datetime(),
    netR: rMultiple,
    risk: risk.optional(),
  })
  .refine(safeEstimate, {
    path: ["risk"],
    message: "The estimated monetary result is out of range.",
  });

export function scenarioResult(netR: number) {
  return netR > 0
    ? PLAN_SCENARIO_RESULT.WIN
    : netR < 0
      ? PLAN_SCENARIO_RESULT.LOSS
      : PLAN_SCENARIO_RESULT.BREAKEVEN;
}

export const planScenarioSchema = z
  .object({
    result: z.enum(PLAN_SCENARIO_RESULT),
    netR: rMultiple.optional(),
    closedAt: z.iso.datetime().optional(),
    risk: risk.optional(),
  })
  .refine(
    ({ netR, result }) => netR === undefined || scenarioResult(netR) === result,
    {
      path: ["netR"],
      message: "R must match the scenario result.",
    },
  )
  .refine(safeEstimate, {
    path: ["risk"],
    message: "The estimated monetary result is out of range.",
  });

const assessment = {
  forecast: z.enum(PLAN_FORECAST).optional(),
  mistake: z.string().trim().min(1).max(PLAN_TEXT_LIMIT).optional(),
};
const executionWithoutEntry = z.enum([
  PLAN_EXECUTION.FOLLOWED,
  PLAN_EXECUTION.DEVIATED,
]);

export const planReviewSchema = z.discriminatedUnion("status", [
  z.object({ status: z.literal(PLAN_STATUS.WAITING) }),
  z.object({ status: z.literal(PLAN_STATUS.IN_PROGRESS) }),
  z.object({
    ...assessment,
    status: z.literal(PLAN_STATUS.ACTIVATED),
    scenario: planScenarioSchema.optional(),
    execution: z.enum(PLAN_EXECUTION).optional(),
  }),
  z.object({
    ...assessment,
    status: z.literal(PLAN_STATUS.NOT_ACTIVATED),
    activationReason: z.enum(PLAN_ACTIVATION_REASON),
    execution: executionWithoutEntry.optional(),
  }),
  z.object({
    ...assessment,
    status: z.literal(PLAN_STATUS.UNDETERMINED),
    execution: executionWithoutEntry.optional(),
  }),
  z.object({ status: z.literal(PLAN_STATUS.WORKED) }),
  z.object({
    status: z.literal(PLAN_STATUS.FAILED),
    reason: z.string().trim().min(1).max(PLAN_TEXT_LIMIT),
  }),
  z.object({
    status: z.literal(PLAN_OPPORTUNITY_STATUSES),
    outcome: missedOutcomeSchema.nullable(),
  }),
]);

export function isStructuredPlanReview(
  review: PlanReview,
): review is StructuredPlanReview {
  return PLAN_ASSESSED_STATUSES.some((status) => status === review.status);
}

export function isLegacyPlanReview(review: PlanReview) {
  return !PLAN_REVIEW_STATUSES.some((status) => status === review.status);
}

export function isMissedPlan(review: PlanReview) {
  return (
    "outcome" in review ||
    (review.status === PLAN_STATUS.ACTIVATED &&
      review.execution === PLAN_EXECUTION.MISSED)
  );
}

export function planMissedOutcome(review: PlanReview) {
  if ("outcome" in review) return review.outcome;
  if (
    review.status !== PLAN_STATUS.ACTIVATED ||
    review.execution !== PLAN_EXECUTION.MISSED
  )
    return null;

  const { scenario } = review;
  return scenario?.closedAt && scenario.netR !== undefined
    ? { closedAt: scenario.closedAt, netR: scenario.netR, risk: scenario.risk }
    : null;
}
