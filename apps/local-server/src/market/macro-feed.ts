import { PERCENT_TO_BASIS_POINTS } from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import {
  MACRO_DAILY_CACHE_MS,
  MACRO_ODDS_CACHE_MS,
  MACRO_SPREAD_SESSIONS,
} from "./constants.ts";
import {
  readEcbRate,
  readFedRate,
  readGermanyYield,
  readTreasuryYields,
} from "./macro-rates.ts";
import { cacheMacroSource } from "./macro-source.ts";
import { readPolymarketFed } from "./polymarket-fed.ts";
import type {
  DailySeries,
  MacroReader,
  MarketFeedOptions,
  MacroSourceSnapshot,
  PolymarketFedQuote,
} from "./types.ts";

function changeBps(value: number, prior?: number) {
  return prior === undefined
    ? null
    : Math.round((value - prior) * PERCENT_TO_BASIS_POINTS);
}

function latestYield(series: DailySeries, stale: boolean) {
  const [day, prior] = [...series.keys()].sort().reverse();
  const value = series.get(day);
  return value === undefined
    ? null
    : {
        day,
        value,
        dailyChangeBps: changeBps(value, series.get(prior)),
        stale,
      };
}

function latestSpread(us: DailySeries, germany: DailySeries, stale: boolean) {
  const days = [...us.keys()]
    .filter((day) => germany.has(day))
    .sort()
    .reverse();
  const [day] = days;
  const americanYield = us.get(day);
  const germanYield = germany.get(day);
  if (americanYield === undefined || germanYield === undefined) return null;
  const spread = americanYield - germanYield;
  function changeFrom(index: number) {
    const from = days[index];
    const previousUs = us.get(from);
    const previousDe = germany.get(from);
    return changeBps(
      spread,
      previousUs === undefined || previousDe === undefined
        ? undefined
        : previousUs - previousDe,
    );
  }
  return {
    day,
    value: Math.round(spread * PERCENT_TO_BASIS_POINTS),
    us: americanYield,
    germany: germanYield,
    dailyChangeBps: changeFrom(1),
    weeklyChangeBps: changeFrom(MACRO_SPREAD_SESSIONS),
    stale,
  };
}

export function createMacroReader({
  request = fetch,
  now = Date.now,
}: MarketFeedOptions = {}): MacroReader {
  const daily = <Value>(
    read: (request: typeof fetch, timestamp: number) => Promise<Value>,
  ) =>
    cacheMacroSource(
      (timestamp) => read(request, timestamp),
      now,
      MACRO_DAILY_CACHE_MS,
    );
  const readTreasury = daily(readTreasuryYields);
  const readGermany = daily(readGermanyYield);
  const readFed = daily(readFedRate);
  const readEcb = daily(readEcbRate);
  let meeting: string | undefined;
  let readOdds:
    | ((
        timestamp: number,
      ) => Promise<MacroSourceSnapshot<PolymarketFedQuote> | null>)
    | undefined;

  return async () => {
    const timestamp = now();
    const { next } = fomcDecisionWindow(timestamp);
    if (next !== meeting) {
      meeting = next;
      readOdds = next
        ? cacheMacroSource(
            () => readPolymarketFed(request, next),
            now,
            MACRO_ODDS_CACHE_MS,
          )
        : undefined;
    }

    const [treasury, germany, fed, ecb, odds] = await Promise.all([
      readTreasury(timestamp),
      readGermany(timestamp),
      readFed(timestamp),
      readEcb(timestamp),
      readOdds?.(timestamp),
    ]);
    return {
      us10y: treasury
        ? latestYield(treasury.value.us10y, treasury.stale)
        : null,
      spread2y:
        treasury && germany
          ? latestSpread(
              treasury.value.us2y,
              germany.value,
              treasury.stale || germany.stale,
            )
          : null,
      fedRate: fed ? { ...fed.value, stale: fed.stale } : null,
      ecbRate: ecb ? { ...ecb.value, stale: ecb.stale } : null,
      fedOdds: odds
        ? { ...odds.value, observedAt: odds.observedAt, stale: odds.stale }
        : null,
    };
  };
}
