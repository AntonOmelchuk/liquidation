import {
  positionQuoteResult,
  positionQuoteSymbol,
} from "@liquidation/domain/market/position-quote";
import type { Position } from "@liquidation/domain/trades/types";
import { EMPTY_VALUE } from "../../../shared/constants.ts";
import { numericTone } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { useMarketMessages } from "../../market/messages.ts";
import { useMarketQuotes } from "../../market/quote-context.tsx";
import { quoteIsCurrent } from "../../market/quote-format.ts";
import { useTradeRecordMessages } from "./messages.ts";

export function PositionQuoteCell({ position }: { position?: Position }) {
  const { format } = useLocale();
  const m = useTradeRecordMessages();
  const market = useMarketMessages();
  const { bySymbol, feed } = useMarketQuotes();
  const symbol = position && positionQuoteSymbol(position.symbol);
  const quote = symbol ? bySymbol.get(symbol) : undefined;
  const result =
    position && quote ? positionQuoteResult(position, quote) : null;

  if (!quote || !result) {
    let hint = feed.unavailable ? market.quotesUnavailable : market.noPrice;
    if (position?.prices?.entry === undefined) hint = m.liveNeedsEntry;
    else if (!symbol) hint = m.liveNoSymbol;
    else if (quote) hint = m.liveQuoteBeforeEntry;
    return (
      <td className="trade-number" title={hint}>
        {EMPTY_VALUE}
      </td>
    );
  }

  const current = quoteIsCurrent(quote, feed.receivedAt, feed.unavailable);
  const status = quote.closed ? market.closedMarket : market.lastTick;
  const title = [
    current ? market.updated : status,
    `${quote.symbol} ${format.price.format(result.price)}`,
    format.date.format(Date.parse(quote.at)),
  ].join(" · ");
  const multiple =
    result.r === null
      ? undefined
      : (result.r > 0 ? "+" : "") + format.money.format(result.r) + " R";
  const change =
    result.change === null
      ? undefined
      : format.signedPriceChange.format(result.change);

  return (
    <td className="trade-number" title={title}>
      <span
        className={
          "trade-live-values " +
          (numericTone(result.r ?? result.change ?? 0) ?? "")
        }
      >
        <strong>{multiple ?? change ?? EMPTY_VALUE}</strong>
        {multiple && change && <span>{change}</span>}
      </span>
      {!current && <span className="trade-live-note">{status}</span>}
    </td>
  );
}
