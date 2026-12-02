import {
  CALENDAR_SOURCE,
  MINUTE_MS,
  QUOTE_METALS,
} from "@liquidation/domain/market/constants";

export const DEFAULT_QUOTE_SYMBOLS = ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD"];
export const CALENDAR_POLL_MS = 60_000;
export const CALENDAR_CLOCK_MS = 15_000;
export const FED_WATCH_POLL_MS = 10 * MINUTE_MS;
export const FED_WATCH_TOOL_URL =
  "https://www.cmegroup.com/markets/interest-rates/cme-fedwatch-tool";
export const FOMC_CALENDAR_URL =
  "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm";
export const MARKET_CALENDAR_ID = "market-calendar";
export const MARKET_CALENDAR_HREF = "#" + MARKET_CALENDAR_ID;
export const SHOWN_NEWS_KEY = "liquidation.news-reminders";
export const NEWS_TOAST_DURATION_MS = 12_000;
export const NEWS_TOAST_LIMIT = 3;
export const AUDIO_CONTEXT_STATE = {
  RUNNING: "running",
  CLOSED: "closed",
} as const;
export const NEWS_REMINDER_SOUND = {
  frequencies: [660, 880],
  startDelay: 0.02,
  spacing: 0.14,
  duration: 0.19,
  attack: 0.025,
  peakGain: 0.13,
} as const;
export const REACTION_POLL_MS = 30_000;
export const RELEASE_TIMING = { PAST: "past", NEXT: "next" } as const;
export const QUOTE_POLL_MS = 5_000;
export const QUOTE_FRESH_MS = 75_000;
export const QUOTE_SCROLL_PX_PER_SECOND = 42;

export const MARKET_LINKS = {
  [CALENDAR_SOURCE.FOREX_FACTORY]: "https://www.forexfactory.com/calendar",
  [CALENDAR_SOURCE.BIQUOTE]: "https://biquote.io/",
} as const;

export const METAL_QUOTE_SYMBOLS = new Set<string>(QUOTE_METALS);
export const JPY_QUOTE_CURRENCY = "JPY";
