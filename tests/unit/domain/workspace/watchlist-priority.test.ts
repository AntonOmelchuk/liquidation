import { WATCH_PRIORITY } from "@liquidation/domain/workspace/constants";
import {
  prioritizeWatchItems,
  watchlistSchema,
} from "@liquidation/domain/workspace/planning";
import { expect, test } from "vitest";

const legacyAsset = {
  symbol: "EURUSD",
  narrative: "neutral",
  notes: "",
  planIds: [],
  outcome: "pending",
  review: "",
  screenshotIds: [],
};
const week = { start: "2026-11-30", revision: 1, outlook: "", review: "" };

test("defaults legacy priorities and sorts assets by priority, preserving ties and input order", () => {
  const { items } = watchlistSchema.parse({
    ...week,
    items: [
      { ...legacyAsset, symbol: "GBPUSD", priority: WATCH_PRIORITY.LOW },
      { ...legacyAsset, symbol: "XAUUSD", priority: WATCH_PRIORITY.HIGH },
      legacyAsset,
      { ...legacyAsset, symbol: "NAS100", priority: WATCH_PRIORITY.HIGH },
      { ...legacyAsset, symbol: "USDJPY", priority: WATCH_PRIORITY.MEDIUM },
    ],
  });
  expect(items[2].priority).toBe(WATCH_PRIORITY.MEDIUM);
  expect(prioritizeWatchItems(items).map(({ symbol }) => symbol)).toEqual([
    "XAUUSD",
    "NAS100",
    "EURUSD",
    "USDJPY",
    "GBPUSD",
  ]);
  expect(items.map(({ symbol }) => symbol)).toEqual([
    "GBPUSD",
    "XAUUSD",
    "EURUSD",
    "NAS100",
    "USDJPY",
  ]);
});

test("rejects an unsupported watchlist priority", () => {
  expect(
    watchlistSchema.safeParse({
      ...week,
      items: [{ ...legacyAsset, priority: "critical" }],
    }).success,
  ).toBe(false);
});
