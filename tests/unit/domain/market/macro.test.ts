import { MARKET_IMPACT } from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import {
  eurUsdReleases,
  nextEcbDecision,
} from "@liquidation/domain/market/macro";
import type { CalendarEvent } from "@liquidation/domain/market/types";
import { localDay } from "@liquidation/domain/workspace/period";
import { expect, test } from "vitest";

function release(
  at: string,
  overrides?: Partial<CalendarEvent>,
): CalendarEvent {
  return {
    id: at,
    name: "Inflation",
    at,
    currency: "USD",
    impact: MARKET_IMPACT.HIGH,
    timeKnown: true,
    actual: "",
    forecast: "2.0%",
    previous: "2.1%",
    ...overrides,
  };
}

test("selects the next timed high-impact USD or EUR event and today's latest actual", () => {
  const now = "2026-12-04T12:00:00Z";
  const next = release("2026-12-04T13:30:00Z", { currency: "EUR" });
  const latest = release("2026-12-04T11:30:00Z", { actual: "2.2%" });

  expect(
    eurUsdReleases(
      [
        release("2026-12-04T15:00:00Z"),
        release("2026-12-04T12:30:00Z", { currency: "CNY" }),
        release("2026-12-04T12:45:00Z", { impact: MARKET_IMPACT.MEDIUM }),
        release("2026-12-04T13:00:00Z", { timeKnown: false }),
        release("2026-12-04T13:15:00Z", { allDayOn: "2026-12-04" }),
        release("2026-12-04T11:45:00Z"),
        release("2026-12-04T10:00:00Z", { actual: "1.9%" }),
        release("2026-12-02T15:00:00Z", { actual: "3.0%" }),
        latest,
        next,
      ],
      Date.parse(now),
      localDay(now),
    ),
  ).toEqual({ upcoming: next, latest });
});

test("advances at announcement time and skips the 2027 strategic FOMC meeting", () => {
  expect(fomcDecisionWindow(Date.parse("2026-12-09T18:59:59Z")).next).toBe(
    "2026-12-09T19:00:00Z",
  );
  expect(fomcDecisionWindow(Date.parse("2026-12-09T19:00:00Z"))).toEqual({
    previous: "2026-12-09T19:00:00Z",
    next: "2027-01-27T19:00:00Z",
  });
  expect(fomcDecisionWindow(Date.parse("2027-10-26T18:00:00Z")).next).toBe(
    "2027-11-17T19:00:00Z",
  );
});

test("matches ECB release time before and after the clocks change", () => {
  expect(nextEcbDecision(Date.parse("2027-03-18T13:14:59Z"))).toBe(
    "2027-03-18T13:15:00Z",
  );
  expect(nextEcbDecision(Date.parse("2027-03-18T13:15:00Z"))).toBe(
    "2027-04-29T12:15:00Z",
  );
});
