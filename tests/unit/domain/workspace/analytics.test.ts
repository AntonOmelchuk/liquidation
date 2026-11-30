import type { Position, Trade } from "@liquidation/domain/trades/types";
import {
  assessmentCandidates,
  calendarMonth,
  tradeReviewBlocks,
  reviewTrades,
} from "@liquidation/domain/workspace/analytics";
import { PERIOD } from "@liquidation/domain/workspace/constants";
import {
  periodBounds,
  previousPeriod,
} from "@liquidation/domain/workspace/period";
import { describe, expect, it } from "vitest";

function trade(
  openedAt: string,
  closedAt: string,
  profit: number,
  commission = 0,
): Trade {
  return {
    id: crypto.randomUUID(),
    symbol: "EURUSD",
    direction: "long",
    openedAt,
    closedAt,
    profit,
    commission,
    swap: 0,
    risk: 10,
    notes: "",
  };
}
const utcDay = (iso: string) => iso.slice(0, 10);

describe("workspace calendar", () => {
  it("uses the selected time zone's dates, sums fees in cents and excludes dates outside the month", () => {
    const at = (iso: string) =>
      new Date(Date.parse(iso) + 2 * 3600000).toISOString().slice(0, 10);
    const first = trade(
      "2026-10-31T19:00:00Z",
      "2026-10-31T22:00:00Z",
      30.18,
      -0.08,
    );
    const loss = trade("2026-11-02T10:00:00Z", "2026-11-02T20:00:00Z", -5.01);
    const flat = trade("2026-11-03T10:00:00Z", "2026-11-03T17:00:00Z", 3, -3);
    const outside = trade("2026-11-30T19:00:00Z", "2026-11-30T22:00:00Z", 200);
    const calendar = calendarMonth([first, loss, flat, outside], "2026-11", at);
    expect(calendar.days.get("2026-11-01")).toEqual({
      net: 3010,
      trades: [first],
      positions: [],
      wins: 1,
    });
    expect(calendar.days.get("2026-11-03")).toEqual({
      net: 0,
      trades: [flat],
      positions: [],
      wins: 0,
    });
    expect(calendar.days.has("2026-12-01")).toBe(false);
    expect(calendar.weeks[0]).toMatchObject({ active: 1, net: 3010 });
    expect(calendar.weeks[1]).toMatchObject({ active: 2, net: -501 });
    expect(calendar).toMatchObject({ net: 2509, active: 3 });
  });

  it("shows open positions at entry without adding them to realized calendar totals", () => {
    const closed = trade(
      "2026-11-02T10:00:00Z",
      "2026-11-02T14:00:00Z",
      20,
      -2,
    );
    const open: Position = {
      id: crypto.randomUUID(),
      symbol: "GBPUSD",
      direction: "short",
      openedAt: "2026-11-07T23:00:00Z",
      risk: 20,
      notes: "",
      revision: 1,
    };
    const mixed = {
      ...open,
      id: crypto.randomUUID(),
      openedAt: "2026-11-02T00:00:00Z",
    };
    const outside = {
      ...open,
      id: crypto.randomUUID(),
      openedAt: "2026-11-30T23:00:00Z",
    };
    const at = (iso: string) =>
      new Date(Date.parse(iso) + 2 * 3_600_000).toISOString().slice(0, 10);
    const calendar = calendarMonth([closed], "2026-11", at, [
      open,
      mixed,
      outside,
    ]);
    expect(calendar.days.get("2026-11-02")).toEqual({
      trades: [closed],
      positions: [mixed],
      net: 1800,
      wins: 1,
    });
    expect(calendar.days.get("2026-11-08")).toEqual({
      trades: [],
      positions: [open],
      net: 0,
      wins: 0,
    });
    expect(calendar.days.has("2026-12-01")).toBe(false);
    expect(calendar.weeks[1]).toMatchObject({
      active: 2,
      closedDays: 1,
      net: 1800,
    });
    expect(calendar).toMatchObject({ net: 1800, active: 2 });

    const nowClosed = {
      ...trade(open.openedAt, "2026-11-09T09:00:00Z", -10),
      id: open.id,
    };
    const updated = calendarMonth([closed, nowClosed], "2026-11", at, [
      mixed,
      outside,
    ]);
    expect(updated.days.has("2026-11-08")).toBe(false);
    expect(updated.days.get("2026-11-09")?.trades).toEqual([nowClosed]);
  });

  it("handles Monday weeks, leap months and quarters over year boundaries", () => {
    expect(periodBounds(PERIOD.WEEK, "2026-01-01")).toEqual({
      start: "2025-12-29",
      through: "2026-01-04",
    });
    expect(periodBounds(PERIOD.MONTH, "2028-02-29")).toEqual({
      start: "2028-02-01",
      through: "2028-02-29",
    });
    expect(previousPeriod(PERIOD.QUARTER, "2026-01-01")).toEqual({
      start: "2025-10-01",
      through: "2025-12-31",
    });
  });
});

describe("review cohorts", () => {
  it("counts WRC entries, DRC closes and carried trades separately", () => {
    const carried = trade("2026-11-20T13:00:00Z", "2026-11-23T15:00:00Z", -40);
    const laterClose = trade(
      "2026-11-27T12:00:00Z",
      "2026-12-01T12:00:00Z",
      30,
    );
    const open: Position = {
      id: crypto.randomUUID(),
      symbol: "GBPUSD",
      direction: "short",
      openedAt: "2026-11-23T11:00:00Z",
      risk: null,
      notes: "",
      revision: 1,
    };
    const trades = [carried, laterClose];
    expect(reviewTrades(trades, PERIOD.DAY, "2026-11-23", utcDay)).toEqual([
      carried,
    ]);
    expect(reviewTrades(trades, PERIOD.WEEK, "2026-11-23", utcDay)).toEqual([
      laterClose,
    ]);
    expect(reviewTrades(trades, PERIOD.MONTH, "2026-11-23", utcDay)).toEqual([
      carried,
    ]);
    expect(
      assessmentCandidates(trades, [open], PERIOD.DAY, "2026-11-23", utcDay),
    ).toEqual([carried, open]);
    expect(
      assessmentCandidates(trades, [open], PERIOD.WEEK, "2026-11-23", utcDay),
    ).toEqual([carried, laterClose, open]);
  });

  it("keeps closed trades in disjoint blocks anchored to the start of the history", () => {
    const ordered = Array.from({ length: 42 }, (_, hour) =>
      trade(
        "2026-11-20T00:00:00Z",
        new Date(Date.UTC(2026, 10, 21, hour)).toISOString(),
        hour,
      ),
    );
    const blocks = tradeReviewBlocks([
      ...ordered.slice(9),
      ...ordered.slice(0, 9),
    ]);
    expect(blocks).toEqual([
      { number: 1, first: 1, through: 20, trades: ordered.slice(0, 20) },
      { number: 2, first: 21, through: 40, trades: ordered.slice(20, 40) },
      { number: 3, first: 41, through: 60, trades: ordered.slice(40) },
    ]);
    expect(tradeReviewBlocks(ordered.slice(0, 21))).toEqual([
      blocks[0],
      { number: 2, first: 21, through: 40, trades: [ordered[20]] },
    ]);
    expect(tradeReviewBlocks(ordered.slice(0, 40))).toEqual(blocks.slice(0, 2));
    const twentieth = ordered[19];
    const sameClose = { ...ordered[20], closedAt: twentieth.closedAt };
    expect(
      tradeReviewBlocks([sameClose, ...ordered.slice(0, 20).reverse()])[0],
    ).toEqual(blocks[0]);
    expect(tradeReviewBlocks([])).toEqual([]);
  });
});
