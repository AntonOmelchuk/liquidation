import type {
  CalendarFeed,
  CalendarEvent,
  Quote,
  QuoteSnapshot,
} from "@liquidation/domain/market/types";
import type { CSSProperties } from "react";

export type PollResult<Data> = {
  url: string;
  data: Data | undefined;
  failed: boolean;
  receivedAt: number;
};

export type QuoteTapeProps = {
  symbols: readonly string[];
  prices: QuoteSnapshot | undefined;
  receivedAt: number;
  unavailable: boolean;
  paused: boolean;
};
export type MarketQuotes = {
  tickerSymbols: readonly string[];
  bySymbol: ReadonlyMap<string, Quote>;
  feed: Pick<QuoteTapeProps, "prices" | "unavailable" | "receivedAt">;
};

export type QuoteTrackStyle = CSSProperties & { "--quote-segment": string };

export type ReleaseReactionPanelProps = {
  event: CalendarEvent;
  id: string;
  now: number;
  fixedSymbol?: string;
};

export type MarketCalendar = {
  feed: CalendarFeed | undefined;
  now: number;
  today: string;
  upcoming: ReadonlyMap<string, CalendarEvent[]>;
};
