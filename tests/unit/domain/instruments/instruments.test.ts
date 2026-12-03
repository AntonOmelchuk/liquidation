import {
  INSTRUMENT_ICON,
  INSTRUMENT_MARKET,
} from "@liquidation/domain/instruments/constants";
import {
  instrumentIcons,
  instrumentMarket,
  searchInstruments,
} from "@liquidation/domain/instruments/instruments";
import { expect, test } from "vitest";

test("finds symbols and instrument names regardless of case or pair separators", () => {
  expect(searchInstruments(" eur/usd ")[0]?.symbol).toBe("EURUSD");
  expect(searchInstruments("Nasdaq").map(({ symbol }) => symbol)).toEqual([
    "NAS100",
    "NQ",
  ]);
  expect(searchInstruments("custom-ticker")).toEqual([]);
});

test("resolves catalog icons for ticker suffixes and falls back for custom symbols", () => {
  expect(instrumentIcons("eurusd.a")).toEqual(["🇪🇺", "🇺🇸"]);
  expect(instrumentIcons("CUSTOM")).toEqual(["CU"]);
});

test("uses market badges for metals and Nasdaq even with ticker aliases", () => {
  expect(instrumentIcons("xau")).toEqual([INSTRUMENT_ICON.GOLD]);
  expect(instrumentIcons("XAG/USD")).toEqual([INSTRUMENT_ICON.SILVER]);
  for (const ticker of ["NAS100.cash", "Nasdaq", "NDX", "US100_CFD", "NQ"]) {
    expect(instrumentIcons(ticker)).toEqual([INSTRUMENT_ICON.NASDAQ_100]);
    expect(instrumentMarket(ticker)).toBe(INSTRUMENT_MARKET.INDICES);
  }
  expect(searchInstruments("US100")[0]?.symbol).toBe("NAS100");
});

test("assigns a dedicated badge to every catalog instrument outside forex", () => {
  const assets = searchInstruments("").filter(
    ({ market }) => market !== INSTRUMENT_MARKET.FOREX,
  );
  const badges = new Set<string>(Object.values(INSTRUMENT_ICON));
  for (const { symbol } of assets) {
    const icons = instrumentIcons(symbol);
    expect(icons, symbol).toHaveLength(1);
    expect(badges.has(icons[0]), symbol).toBe(true);
  }
});
