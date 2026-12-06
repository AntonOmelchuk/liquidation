import { z } from "zod";
import { screenshotIdsSchema } from "../evidence/screenshots.ts";
import { instrumentSymbolSchema } from "../instruments/symbol.ts";
import { tradeLinksSchema } from "../trades/trade-links.ts";
import { PERIOD, WEEK_LENGTH, WORKSPACE_TEXT_LIMIT } from "./constants.ts";
import { periodBounds } from "./period.ts";

const text = z.string().trim().max(WORKSPACE_TEXT_LIMIT);

export const marketReviewInputSchema = z
  .object({
    symbol: instrumentSymbolSchema,
    start: z.iso.date(),
    timeframe: tradeLinksSchema.shape.timeframe
      .unwrap()
      .transform((value) => value.toUpperCase()),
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
