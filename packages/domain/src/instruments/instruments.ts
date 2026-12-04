import {
  currencies,
  forexPairs,
  INSTRUMENT_ALIASES,
  INSTRUMENT_MARKET,
  otherInstruments,
} from "./constants.ts";
import type { Currency, Instrument } from "./types.ts";

const instruments: readonly Instrument[] = [
  ...Object.entries(forexPairs).flatMap(([base, quotes]) => {
    const [baseName, baseIcon] = currencies[base as Currency];
    return quotes.map((quote) => {
      const [quoteName, quoteIcon] = currencies[quote];
      return {
        symbol: base + quote,
        name: `${baseName} / ${quoteName}`,
        icons: [baseIcon, quoteIcon],
        market: INSTRUMENT_MARKET.FOREX,
      };
    });
  }),
  ...otherInstruments.map(([symbol, name, icon, market]) => ({
    symbol,
    name,
    icons: [icon],
    market,
  })),
];

const bySymbol = new Map(
  instruments.map((instrument) => [instrument.symbol, instrument]),
);

function tickerKey(symbol: string) {
  return symbol.replace(/[\s/-]/g, "");
}

function findInstrument(symbol: string) {
  const base = tickerKey(symbol.split(/[._]/, 1)[0]);
  return (
    bySymbol.get(symbol) ?? bySymbol.get(INSTRUMENT_ALIASES.get(base) ?? base)
  );
}

export function currencyFlag(code: string) {
  const currency = code.trim().toUpperCase();
  return Object.hasOwn(currencies, currency)
    ? currencies[currency as Currency][1]
    : undefined;
}

export function instrumentMarket(
  symbol: string,
): Instrument["market"] | undefined {
  const normalized = symbol.trim().toUpperCase();
  return (
    findInstrument(normalized)?.market ??
    (currencyFlag(normalized) ? INSTRUMENT_MARKET.FOREX : undefined)
  );
}

export function instrumentIcons(symbol: string): readonly string[] {
  const normalized = symbol.trim().toUpperCase();
  return (
    findInstrument(normalized)?.icons ?? [
      currencyFlag(normalized) ?? (normalized.slice(0, 2) || "?"),
    ]
  );
}

export function searchInstruments(query: string) {
  const term = query.trim().toUpperCase();
  const ticker = tickerKey(term);
  const exactSymbol = INSTRUMENT_ALIASES.get(ticker) ?? ticker;
  return instruments
    .filter(
      ({ symbol, name }) =>
        symbol === exactSymbol ||
        (ticker && symbol.includes(ticker)) ||
        name.toUpperCase().includes(term),
    )
    .toSorted((first, second) => {
      const rank = (symbol: string) =>
        symbol === exactSymbol ? 0 : symbol.startsWith(ticker) ? 1 : 2;
      return rank(first.symbol) - rank(second.symbol);
    });
}
