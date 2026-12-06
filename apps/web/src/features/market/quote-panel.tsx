import { usePreferences } from "../../app/preferences.ts";
import { useMarketQuotes } from "./quote-context.tsx";
import { QuoteTape } from "./quote-tape.tsx";

export function QuotePanel() {
  const { tickerSymbols: symbols, feed } = useMarketQuotes();
  const animate = usePreferences((state) => state.quoteMotion);

  if (symbols.length === 0) return null;

  return (
    <div id="market-quotes" className="quote-ticker">
      <QuoteTape symbols={symbols} paused={!animate} {...feed} />
    </div>
  );
}
