import { z } from "zod";
import {
  CALENDAR_SOURCE,
  CALENDAR_STATE,
  CANDLE_INTERVAL,
  MARKET_IMPACT,
  MARKET_ROUTES,
  MAX_QUOTE_SYMBOLS,
  PRICE_QUOTE_SYMBOLS,
  QUOTE_SYMBOLS,
} from "./constants.ts";

const symbolSet = new Set(QUOTE_SYMBOLS);
export const quoteSymbolSchema = z
  .string()
  .refine((value) => symbolSet.has(value));
export const quoteSelectionSchema = z
  .array(quoteSymbolSchema)
  .max(MAX_QUOTE_SYMBOLS)
  .refine((symbols) => new Set(symbols).size === symbols.length);
export const priceQuoteSymbolSchema = z
  .string()
  .refine((value) => PRICE_QUOTE_SYMBOLS.has(value));
export const quoteRequestSchema = z
  .array(priceQuoteSymbolSchema)
  .min(1)
  .max(PRICE_QUOTE_SYMBOLS.size)
  .refine((symbols) => new Set(symbols).size === symbols.length);

export const marketImpactSchema = z.union([
  z.literal(MARKET_IMPACT.LOW),
  z.literal(MARKET_IMPACT.MEDIUM),
  z.literal(MARKET_IMPACT.HIGH),
]);

const eventSchema = z.object({
  id: z.string(),
  name: z.string(),
  currency: z.string(),
  at: z.iso.datetime(),
  timeKnown: z.boolean(),
  allDayOn: z.iso.date().optional(),
  impact: marketImpactSchema,
  actual: z.string(),
  forecast: z.string(),
  previous: z.string(),
});

export const calendarFeedSchema = z.object({
  source: z.enum(CALENDAR_SOURCE),
  state: z.enum(CALENDAR_STATE),
  fetchedAt: z.iso.datetime().nullable(),
  events: z.array(eventSchema),
});

const datedMacroValue = z.object({
  day: z.iso.date(),
  stale: z.boolean(),
});

const dailyYieldSchema = datedMacroValue.extend({
  value: z.number(),
  dailyChangeBps: z.number().int().nullable(),
});

const fedOddsSchema = datedMacroValue
  .extend({
    meetingDay: z.iso.date(),
    hikeProbability: z.number().min(0).max(1).nullable(),
    hike25Probability: z.number().min(0).max(1).nullable(),
    dailyChange: z.number().min(-1).max(1).nullable(),
  })
  .refine(
    ({ day, meetingDay, hike25Probability, hikeProbability }) =>
      day <= meetingDay &&
      (hikeProbability !== null || hike25Probability !== null) &&
      (hike25Probability === null ||
        hikeProbability === null ||
        hike25Probability <= hikeProbability),
  );

export const macroSnapshotSchema = z.object({
  us10y: dailyYieldSchema.nullable(),
  spread2y: dailyYieldSchema
    .extend({
      value: z.number().int(),
      us: z.number(),
      germany: z.number(),
      weeklyChangeBps: z.number().int().nullable(),
    })
    .nullable(),
  fedRate: datedMacroValue
    .extend({
      lower: z.number(),
      upper: z.number(),
    })
    .refine(({ lower, upper }) => lower <= upper)
    .nullable(),
  ecbRate: datedMacroValue.extend({ value: z.number() }).nullable(),
  fedOdds: fedOddsSchema.nullable(),
});

export const quoteSchema = z.object({
  symbol: priceQuoteSymbolSchema,
  price: z.number().positive(),
  bid: z.number().positive().optional(),
  ask: z.number().positive().optional(),
  at: z.iso.datetime(),
  stale: z.boolean(),
  closed: z.boolean(),
  changePercent: z.number().optional(),
});

export const quoteSnapshotSchema = z
  .array(quoteSchema)
  .max(PRICE_QUOTE_SYMBOLS.size);

export const releaseReactionQuerySchema = z.object({
  symbol: quoteSymbolSchema,
  at: z.iso.datetime(),
});

const observedPrice = z.number().positive().nullable();

export const releaseReactionSchema = releaseReactionQuerySchema.extend({
  interval: z.enum(CANDLE_INTERVAL).nullable(),
  before: observedPrice,
  closes: z.tuple([observedPrice, observedPrice]),
});

export const measuredReactionSchema = releaseReactionSchema.extend({
  interval: z.enum(CANDLE_INTERVAL),
  before: z.number().positive(),
});

export const releaseObservationSchema = z
  .object({
    event: eventSchema,
    source: z.enum(CALENDAR_SOURCE),
    reaction: measuredReactionSchema,
    comparison: z.literal(true).optional(),
  })
  .refine(
    ({ event, reaction }) =>
      event.timeKnown &&
      !event.allDayOn &&
      Date.parse(event.at) === Date.parse(reaction.at) &&
      reaction.closes.some((close) => close !== null),
  );

export const releaseHistorySchema = z.array(releaseObservationSchema);

export function isMarketRoute(path?: string) {
  return (
    path === MARKET_ROUTES.calendar ||
    path === MARKET_ROUTES.quotes ||
    path === MARKET_ROUTES.reaction ||
    path === MARKET_ROUTES.reactions ||
    path === MARKET_ROUTES.macro
  );
}
