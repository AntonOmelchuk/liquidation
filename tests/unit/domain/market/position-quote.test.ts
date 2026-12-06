import {
  positionQuoteResult,
  positionQuoteSymbol,
} from "@liquidation/domain/market/position-quote";
import { expect, test } from "vitest";

const long = {
  symbol: "EURUSD",
  direction: "long",
  openedAt: "2026-11-24T10:00:00Z",
  prices: { entry: 100, stop: 99 },
  breakeven: true,
} as const;
const quote = {
  symbol: "EURUSD",
  price: 101,
  bid: 100.5,
  ask: 101.5,
  at: "2026-11-24T10:01:00Z",
  stale: false,
  closed: false,
};

test("marks longs at bid and shorts at ask against the original stop", () => {
  expect(positionQuoteResult(long, quote)).toEqual({
    price: 100.5,
    r: 0.5,
    change: 0.005,
  });
  expect(
    positionQuoteResult(
      { ...long, direction: "short", prices: { entry: 100, stop: 101 } },
      quote,
    ),
  ).toEqual({ price: 101.5, r: -1.5, change: -0.015 });
});

test("uses mid when a quote side is unavailable and shows price change without a stop", () => {
  expect(
    positionQuoteResult(
      { ...long, prices: { entry: 100 } },
      { ...quote, bid: undefined },
    ),
  ).toEqual({ price: 101, r: null, change: 0.01 });
  expect(positionQuoteResult({ ...long, prices: undefined }, quote)).toBeNull();
});

test("uses the provider's index symbol and rejects a mismatched or pre-entry quote", () => {
  expect(positionQuoteSymbol("NAS100")).toBe("USTEC");
  expect(positionQuoteSymbol("US100")).toBe("USTEC");
  expect(positionQuoteSymbol("NQ")).toBeUndefined();
  expect(positionQuoteResult(long, { ...quote, symbol: "GBPUSD" })).toBeNull();
  expect(
    positionQuoteResult(long, { ...quote, at: "2026-11-24T09:59:59Z" }),
  ).toBeNull();
});
