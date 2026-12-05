import { polymarketSlugSchema } from "@liquidation/domain/market/contracts";
import { z } from "zod";
import {
  POLYMARKET_DATE_TOLERANCE_MS,
  POLYMARKET_MARKETS,
  POLYMARKET_NO,
  POLYMARKET_SEARCH_LIMIT,
  POLYMARKET_SEARCH_URL,
  POLYMARKET_YES,
} from "./constants.ts";
import { fetchMacroSource } from "./macro-source.ts";
import type { PolymarketFedQuote } from "./types.ts";

const searchSchema = z.object({ events: z.array(z.unknown()).nullish() });
const eventSchema = z.object({
  title: z.string(),
  slug: polymarketSlugSchema,
  active: z.literal(true),
  closed: z.literal(false),
  negRisk: z.literal(true),
  markets: z.array(z.unknown()).length(Object.keys(POLYMARKET_MARKETS).length),
});
const marketSchema = z.object({
  question: z.string(),
  groupItemTitle: z.enum(POLYMARKET_MARKETS),
  active: z.literal(true),
  closed: z.literal(false),
  endDate: z.iso.datetime(),
  outcomes: z.string(),
  outcomePrices: z.string(),
  oneDayPriceChange: z.number().min(-1).max(1).nullish(),
});
const pairSchema = z.tuple([z.string().min(1), z.string().min(1)]);
const probabilityFormat = /^(?:0(?:\.\d+)?|1(?:\.0+)?)$/u;
const monthName = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
});

function yesPrice(outcomes: string, prices: string) {
  try {
    const labels = pairSchema.parse(JSON.parse(outcomes));
    const yes = labels.indexOf(POLYMARKET_YES);
    if (yes < 0 || !labels.includes(POLYMARKET_NO)) return null;
    const price = pairSchema.parse(JSON.parse(prices))[yes];
    return probabilityFormat.test(price) ? Number(price) : null;
  } catch {
    return null;
  }
}

export async function readPolymarketFed(
  request: typeof fetch,
  nextDecision: string,
): Promise<PolymarketFedQuote> {
  const decision = new Date(nextDecision);
  const month = monthName.format(decision);
  const dateLabel = month + " " + decision.getUTCFullYear();
  const title = "Fed Decision in " + month;
  const url = new URL(POLYMARKET_SEARCH_URL);
  url.search = new URLSearchParams({
    q: title,
    limit_per_type: POLYMARKET_SEARCH_LIMIT,
  }).toString();
  const response = await fetchMacroSource(request, url, "application/json");
  const { events } = searchSchema.parse(await response.json());
  for (const candidate of events ?? []) {
    const event = eventSchema.safeParse(candidate);
    if (!event.success || event.data.title !== title + "?") continue;
    const markets = event.data.markets.flatMap((value) => {
      const market = marketSchema.safeParse(value);
      if (!market.success) return [];
      const data = market.data;
      const end = Date.parse(data.endDate);
      if (
        !data.question.includes(dateLabel) ||
        end < decision.getTime() ||
        end - decision.getTime() > POLYMARKET_DATE_TOLERANCE_MS
      )
        return [];
      const probability = yesPrice(data.outcomes, data.outcomePrices);
      return probability === null ? [] : [{ ...data, probability }];
    });
    const byOutcome = new Map(
      markets.map((market) => [market.groupItemTitle, market]),
    );
    if (byOutcome.size !== event.data.markets.length) continue;
    const quarter = byOutcome.get(POLYMARKET_MARKETS.HIKE_25);
    const larger = byOutcome.get(POLYMARKET_MARKETS.HIKE_50);
    if (!quarter || !larger) continue;
    const hikeProbability = quarter.probability + larger.probability;
    if (hikeProbability > 1) continue;
    const change =
      quarter.oneDayPriceChange == null || larger.oneDayPriceChange == null
        ? null
        : quarter.oneDayPriceChange + larger.oneDayPriceChange;
    const previous = change === null ? null : hikeProbability - change;
    return {
      meetingDay: nextDecision.slice(0, 10),
      eventSlug: event.data.slug,
      hikeProbability,
      hike25Probability: quarter.probability,
      dailyChange:
        previous !== null && previous >= 0 && previous <= 1 ? change : null,
    };
  }
  throw new Error("Polymarket odds for the next FOMC decision unavailable.");
}
