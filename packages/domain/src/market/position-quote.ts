import { INSTRUMENT_ALIASES } from "../instruments/constants.ts";
import { TRADE_SIDE } from "../trades/constants.ts";
import { priceMoveR } from "../trades/prices.ts";
import type { Position } from "../trades/types.ts";
import { POSITION_QUOTE_ALIASES, PRICE_QUOTE_SYMBOLS } from "./constants.ts";
import type { Quote } from "./types.ts";

export function positionQuoteSymbol(symbol: string) {
  const instrument = INSTRUMENT_ALIASES.get(symbol) ?? symbol;
  const quoteSymbol = POSITION_QUOTE_ALIASES.get(instrument) ?? instrument;
  return PRICE_QUOTE_SYMBOLS.has(quoteSymbol) ? quoteSymbol : undefined;
}

export function positionQuoteResult(
  position: Pick<Position, "symbol" | "direction" | "openedAt" | "prices">,
  quote: Quote,
) {
  const { symbol, direction, openedAt, prices } = position;
  const entry = prices?.entry;
  if (
    entry === undefined ||
    quote.symbol !== positionQuoteSymbol(symbol) ||
    Date.parse(quote.at) < Date.parse(openedAt)
  )
    return null;

  const long = direction === TRADE_SIDE.LONG;
  const price = (long ? quote.bid : quote.ask) ?? quote.price;
  const multiple = priceMoveR(direction, prices, price);
  const change = (long ? price - entry : entry - price) / entry;
  return {
    price,
    r: Number.isFinite(multiple) ? multiple : null,
    change: Number.isFinite(change) ? change : null,
  };
}
