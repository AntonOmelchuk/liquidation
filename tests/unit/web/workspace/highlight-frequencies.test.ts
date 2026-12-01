import { expect, test } from "vitest";
import { highlightFrequencies } from "../../../../apps/web/src/features/workspace/highlights/highlight-frequencies.ts";
import type { HighlightRecord } from "../../../../apps/web/src/features/workspace/highlights/types.ts";

test("counts repeated highlight attributes on journal trades and manual examples", () => {
  const book = { id: "2e54c975-e615-48df-8600-60cefa849edc" };
  const entry = { id: "example", revision: 1, featured: true, note: "" };
  const rows: HighlightRecord[] = [
    {
      entry,
      trade: {
        id: entry.id,
        symbol: "EURUSD",
        direction: "long",
        openedAt: "2026-11-20T10:00:00Z",
        closedAt: "2026-11-20T11:00:00Z",
        profit: 50,
        commission: 0,
        swap: 0,
        risk: 25,
        notes: "",
      },
      details: {
        direction: "long",
        market: "forex",
        timeframe: "h4",
        model: "Sweep",
        style: "Swing",
        type: "continuation",
        playbook: book,
        rr: 2.001,
      },
    },
    {
      entry: {
        ...entry,
        id: "manual-a",
        example: { title: "Forex", symbol: "EURUSD" },
      },
      details: {
        direction: "short",
        market: "forex",
        timeframe: "H4",
        model: "sweep",
        style: "swing",
        type: "continuation",
        playbook: book,
        rr: 2,
      },
    },
    {
      entry: { ...entry, id: "manual-b", example: { title: "Index" } },
      details: { market: "indices", timeframe: "M5", type: "reversal" },
    },
  ];
  const groups = highlightFrequencies(
    rows,
    new Intl.NumberFormat("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }),
  );
  expect(groups.symbols).toEqual([
    { value: "EURUSD", count: 2 },
    { value: undefined, count: 1 },
  ]);
  expect(groups.timeframes).toEqual([
    { value: "H4", count: 2 },
    { value: "M5", count: 1 },
  ]);
  expect(groups.markets[0]).toEqual({ value: "forex", count: 2 });
  expect(groups.styles[0]).toEqual({ value: "Swing", count: 2 });
  expect(groups.types[0]).toEqual({ value: "continuation", count: 2 });
  expect(groups.playbooks[0]).toEqual({ value: book.id, count: 2 });
  expect(groups.ratios[0]).toEqual({ value: "2.00", count: 2 });
  expect(groups.directions).toEqual([
    { value: "long", count: 1 },
    { value: "short", count: 1 },
    { value: undefined, count: 1 },
  ]);
});
