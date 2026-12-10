import { z } from "zod";
import {
  CALENDAR_SOURCE,
  PERCENT_TO_BASIS_POINTS,
  QUOTE_FX_PAIRS,
} from "../market/constants.ts";
import {
  calendarFeedSchema,
  macroSnapshotSchema,
} from "../market/contracts.ts";
import { instrumentNewsCurrencies } from "../market/news-reminders.ts";
import { PLAN_NARRATIVES } from "../plans/constants.ts";
import { MARKET_CONDITION } from "../progress/constants.ts";
import { WORKSPACE_TEXT_LIMIT } from "./constants.ts";

export const RATE_BASIS = {
  POLICY: "policy",
  MEETING: "meeting",
  OIS: "ois",
  YIELD: "yield",
} as const;

export const SESSION_PHASES = ["before", "after"] as const;
export const SESSION_ROUTINE = [
  "research",
  "calendar",
  "expectations",
  "yields",
  "positioning",
] as const;
export const SESSION_PROFILE_FIELDS = [
  "defense",
  "poc",
  "migration",
  "balance",
  "acceptance",
] as const;
export const SESSION_NOTE_FIELDS = [
  "dxy",
  "flows",
  "pricedIn",
  "hawkish",
  "dovish",
  "reaction",
  "conclusion",
  "setup",
  ...SESSION_PROFILE_FIELDS,
] as const;
export const SESSION_LABEL_LIMIT = 180;

const fxSymbols = new Set(QUOTE_FX_PAIRS.map(({ symbol }) => symbol));
const label = z.string().trim().max(SESSION_LABEL_LIMIT);
const observation = z.object({
  base: z.number(),
  quote: z.number(),
  observedAt: z.iso.datetime(),
  source: label.min(1),
});
const rates = z.object({
  basis: z.enum(RATE_BASIS),
  horizon: label,
  before: observation.optional(),
  after: observation.optional(),
});

export const sessionAnalysisInputSchema = z
  .object({
    day: z.iso.date(),
    symbol: z.string().refine((value) => fxSymbols.has(value)),
    title: label,
    marketCondition: z.enum(MARKET_CONDITION).optional(),
    routine: z.array(z.enum(SESSION_ROUTINE)).max(SESSION_ROUTINE.length),
    rates,
    calendar: z
      .object({
        source: z.enum(CALENDAR_SOURCE),
        event: calendarFeedSchema.shape.events.element,
      })
      .optional(),
    macro: z
      .object({ capturedAt: z.iso.datetime(), data: macroSnapshotSchema })
      .optional(),
    bias: z.enum(PLAN_NARRATIVES).optional(),
    notes: z.record(
      z.enum(SESSION_NOTE_FIELDS),
      z.string().trim().max(WORKSPACE_TEXT_LIMIT),
    ),
  })
  .refine(
    ({ rates: { basis, horizon, before, after } }) =>
      (basis === RATE_BASIS.POLICY || horizon || (!before && !after)) &&
      (!before ||
        !after ||
        Date.parse(before.observedAt) <= Date.parse(after.observedAt)),
    { path: ["rates"] },
  )
  .refine(
    ({ calendar, symbol }) =>
      !calendar ||
      instrumentNewsCurrencies(symbol).includes(calendar.event.currency),
    { path: ["calendar"] },
  );

export const sessionAnalysisSchema = sessionAnalysisInputSchema.safeExtend({
  id: z.uuid(),
  revision: z.number().int().positive(),
  marketConditionAt: z.iso.datetime().optional(),
});

export function sessionSpreadBps(observation?: {
  base: number;
  quote: number;
}) {
  if (!observation) return undefined;
  const { base, quote } = observation;
  const factor = PERCENT_TO_BASIS_POINTS;
  const hundredths = (base - quote) * factor ** 2;
  if (!Number.isFinite(hundredths)) return undefined;
  return Math.round(hundredths) / factor || 0;
}
