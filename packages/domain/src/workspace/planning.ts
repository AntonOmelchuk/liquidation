import { z } from "zod";
import { screenshotIdsSchema } from "../evidence/screenshots.ts";
import { instrumentSymbolSchema } from "../instruments/symbol.ts";
import { PLAN_NARRATIVES } from "../plans/constants.ts";
import { missedOutcomeSchema } from "../plans/plan.ts";
import { playbookLinkSchema } from "../playbooks/playbook.ts";
import { TRADE_SIDE } from "../trades/constants.ts";
import { validPriceGeometry } from "../trades/prices.ts";
import { tradeLinksSchema } from "../trades/trade-links.ts";
import {
  BREAKEVEN_REVIEW_REASONS,
  MISSED_REASON,
  MISSED_REASONS,
  PERIOD,
  REPORT_GRADES,
  WATCH_OUTCOMES,
  WATCH_PRIORITIES,
  WATCH_PRIORITY,
  WATCHLIST_LIMIT,
  WEEK_LENGTH,
  WORKSPACE_TEXT_LIMIT,
} from "./constants.ts";
import { periodBounds, shiftDay } from "./period.ts";
import type { MissedReason, WatchItem, WeeklyWatchlist } from "./types.ts";

const text = z.string().trim().max(WORKSPACE_TEXT_LIMIT);
const revision = z.number().int().positive();

export const thoughtInputSchema = z
  .object({
    text,
    screenshotIds: screenshotIdsSchema,
  })
  .refine(
    ({ text, screenshotIds }) => Boolean(text || screenshotIds.length),
    "Write a thought or attach a chart.",
  );

const watchItemSchema = z.object({
  symbol: instrumentSymbolSchema,
  priority: z.enum(WATCH_PRIORITIES).default(WATCH_PRIORITY.MEDIUM),
  narrative: z.enum(PLAN_NARRATIVES),
  notes: text,
  planIds: z
    .array(z.uuid())
    .max(WATCHLIST_LIMIT)
    .refine((ids) => new Set(ids).size === ids.length),
  outcome: z.enum(WATCH_OUTCOMES),
  review: text,
  screenshotIds: screenshotIdsSchema,
});

export const watchlistInputSchema = z.object({
  outlook: text,
  review: text,
  grade: z.enum(REPORT_GRADES).optional(),
  items: z
    .array(watchItemSchema)
    .max(WATCHLIST_LIMIT)
    .refine(
      (items) =>
        new Set(items.map(({ symbol }) => symbol)).size === items.length,
      "A symbol can appear once per week.",
    ),
});

export function prioritizeWatchItems(items: readonly WatchItem[]) {
  return items.toSorted(
    (a, b) =>
      WATCH_PRIORITIES.indexOf(a.priority) -
      WATCH_PRIORITIES.indexOf(b.priority),
  );
}

export function watchlistWeeks(
  entries: readonly WeeklyWatchlist[],
  today: string,
) {
  const current = periodBounds(PERIOD.WEEK, today).start;
  const latest = entries.reduce<string | undefined>(
    (latest, { start }) => (!latest || start > latest ? start : latest),
    undefined,
  );
  const primary = latest && latest >= current ? latest : current;
  return {
    primary,
    next: latest === primary ? shiftDay(primary, WEEK_LENGTH) : primary,
  };
}

export function isBreakevenReviewReason(reason: MissedReason) {
  return BREAKEVEN_REVIEW_REASONS.some((value) => value === reason);
}

const {
  timeframe,
  style,
  session,
  entryType,
  limitEntryTest,
  account,
  accountId,
  prices,
  breakeven,
} = tradeLinksSchema.shape;

export const missedInputSchema = z
  .object({
    symbol: instrumentSymbolSchema,
    direction: z.enum(TRADE_SIDE),
    missedAt: z.iso.datetime(),
    reason: z.enum(MISSED_REASONS),
    notes: text,
    planId: z.uuid().optional(),
    marketReviewId: z.uuid().optional(),
    playbook: playbookLinkSchema.omit({ management: true }).optional(),
    timeframe,
    style,
    session,
    entryType,
    limitEntryTest,
    account,
    accountId,
    prices,
    breakeven,
    outcome: missedOutcomeSchema.nullable(),
    screenshotIds: screenshotIdsSchema,
  })
  .refine(({ direction, prices }) => validPriceGeometry(direction, prices), {
    path: ["prices"],
    message: "Check the initial stop, target and excursion prices.",
  })
  .refine(
    ({ missedAt, outcome }) =>
      !outcome || Date.parse(outcome.closedAt) >= Date.parse(missedAt),
    {
      path: ["outcome", "closedAt"],
      message: "The hypothetical exit is too early.",
    },
  )
  .refine(
    ({ reason, outcome }) => {
      if (!outcome || !isBreakevenReviewReason(reason)) return true;
      return reason === MISSED_REASON.WORKED_AFTER_BE
        ? outcome.netR > 0
        : outcome.netR < 0;
    },
    {
      path: ["outcome", "netR"],
      message: "The BE estimate must match the selected outcome.",
    },
  );

export const thoughtSchema = thoughtInputSchema.safeExtend({
  day: z.iso.date(),
  revision,
});
export const watchlistSchema = watchlistInputSchema
  .extend({ start: z.iso.date(), revision })
  .refine(({ start }) => periodBounds(PERIOD.WEEK, start).start === start);
export const missedTradeSchema = missedInputSchema.safeExtend({
  id: z.uuid(),
  revision,
});
