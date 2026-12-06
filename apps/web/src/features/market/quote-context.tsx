import { positionQuoteSymbol } from "@liquidation/domain/market/position-quote";
import { createContext, useContext, useMemo } from "react";
import type { PropsWithChildren } from "react";
import { useJournal } from "../journal/data/store.ts";
import { useQuoteFeed } from "./feeds.ts";
import type { MarketQuotes } from "./types.ts";
import { useQuoteSymbols } from "./use-quote-symbols.ts";

const QuoteContext = createContext<MarketQuotes | null>(null);

export function MarketQuotesProvider({ children }: PropsWithChildren) {
  const tickerSymbols = useQuoteSymbols();
  const positions = useJournal((state) => state.positions);
  const selection = useMemo(() => {
    const symbols = new Set(tickerSymbols);
    for (const position of positions) {
      const symbol = positionQuoteSymbol(position.symbol);
      if (symbol && position.prices?.entry !== undefined) symbols.add(symbol);
    }
    return [...symbols].sort().join(",");
  }, [positions, tickerSymbols]);
  const feed = useQuoteFeed(selection);
  const bySymbol = useMemo(
    () => new Map(feed.prices?.map((quote) => [quote.symbol, quote])),
    [feed.prices],
  );

  return (
    <QuoteContext.Provider value={{ tickerSymbols, bySymbol, feed }}>
      {children}
    </QuoteContext.Provider>
  );
}

export function useMarketQuotes() {
  const quotes = useContext(QuoteContext);
  if (!quotes) throw new Error("MarketQuotesProvider is required.");
  return quotes;
}
