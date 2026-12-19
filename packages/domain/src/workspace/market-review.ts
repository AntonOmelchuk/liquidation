import { z } from "zod";
import { screenshotIdsSchema } from "../evidence/screenshots.ts";
import { instrumentSymbolSchema } from "../instruments/symbol.ts";
import { tradeLinksSchema } from "../trades/trade-links.ts";
import { PERIOD, WEEK_LENGTH, WORKSPACE_TEXT_LIMIT } from "./constants.ts";
import { periodBounds } from "./period.ts";
import type { MarketReviewOutcomes } from "./types.ts";

const text = z.string().trim().max(WORKSPACE_TEXT_LIMIT);
const outcomeCount = z.int().nonnegative();
export const MARKET_REVIEW_OUTCOMES = ["tp", "sl", "be"] as const;

export const marketReviewOutcomesSchema = z
  .object({ tp: outcomeCount, sl: outcomeCount, be: outcomeCount })
  .refine(({ tp, sl, be }) => Number.isSafeInteger(tp + sl + be), {
    message: "The total number of outcomes is too large.",
  });

export function marketReviewOutcomeStats({ tp, sl, be }: MarketReviewOutcomes) {
  const total = tp + sl + be;
  return { total, winRate: total > 0 ? tp / total : null };
}

export const marketReviewInputSchema = z
  .object({
    symbol: instrumentSymbolSchema,
    start: z.iso.date(),
    timeframe: tradeLinksSchema.shape.timeframe
      .unwrap()
      .transform((value) => value.toUpperCase())
      .optional(),
    outcomes: marketReviewOutcomesSchema.optional(),
    days: z.array(text).length(WEEK_LENGTH),
    summary: text,
    question: text,
    screenshotIds: screenshotIdsSchema,
  })
  .refine(({ start }) => periodBounds(PERIOD.WEEK, start).start === start);

export const marketReviewSchema = marketReviewInputSchema.safeExtend({
  id: z.uuid(),
  revision: z.number().int().positive(),
  updatedAt: z.iso.datetime(),
});
