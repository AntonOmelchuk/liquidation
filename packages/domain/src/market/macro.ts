import { localDay } from "../workspace/period.ts";
import { ECB_DECISIONS_UTC, EURUSD, MARKET_IMPACT } from "./constants.ts";
import {
  instrumentNewsCurrencies,
  scheduledReleaseTime,
} from "./news-reminders.ts";
import type { CalendarEvent } from "./types.ts";

const eurUsdCurrencies = new Set(instrumentNewsCurrencies(EURUSD));

export function nextEcbDecision(now: number) {
  return ECB_DECISIONS_UTC.find((decision) => Date.parse(decision) > now);
}

export function eurUsdReleases(
  events: readonly CalendarEvent[],
  now: number,
  today: string,
) {
  let upcoming: CalendarEvent | undefined;
  let latest: CalendarEvent | undefined;
  for (const event of events) {
    if (
      event.impact !== MARKET_IMPACT.HIGH ||
      !eurUsdCurrencies.has(event.currency)
    )
      continue;
    const at = scheduledReleaseTime(event);
    if (at === null) continue;
    if (at > now) {
      if (!upcoming || event.at < upcoming.at) upcoming = event;
    } else if (
      event.actual.trim() &&
      localDay(event.at) === today &&
      (!latest || event.at > latest.at)
    ) {
      latest = event;
    }
  }
  return { upcoming, latest };
}
