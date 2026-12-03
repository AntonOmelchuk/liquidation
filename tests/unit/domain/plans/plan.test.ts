import { comparePlanPerformance } from "@liquidation/domain/analytics/plan-performance";
import { summarizePlanReviews } from "@liquidation/domain/analytics/plan-review-summary";
import {
  PLAN_ACTIVATION_REASON,
  PLAN_FORECAST,
  PLAN_SCENARIO_RESULT,
  PLAN_STATUS,
} from "@liquidation/domain/plans/constants";
import {
  planReviewSchema,
  planSetupSchema,
} from "@liquidation/domain/plans/plan";
import type { Plan } from "@liquidation/domain/plans/types";
import type { Trade } from "@liquidation/domain/trades/types";
import { expect, test } from "vitest";

const setup = {
  title: "London reversal",
  symbol: "EURUSD",
  direction: "long" as const,
  entryCondition: "Entry after a sweep and a reclaim.",
  entry: 1.09,
  stop: 1.088,
  target: 1.094,
};

test("validates setup prices and requires a reason for failed plans", () => {
  expect(planSetupSchema.safeParse(setup).success).toBe(true);
  expect(
    planSetupSchema.safeParse({ ...setup, direction: "short" }).success,
  ).toBe(false);
  expect(
    planReviewSchema.safeParse({ status: "failed", reason: "  " }).success,
  ).toBe(false);
  expect(
    planReviewSchema.parse({
      status: "failed",
      reason: " Invalidation before entry ",
    }),
  ).toEqual({
    status: "failed",
    reason: "Invalidation before entry",
  });
  expect(
    planReviewSchema.safeParse({ status: "missed", outcome: null }).success,
  ).toBe(true);
  expect(
    planReviewSchema.safeParse({ status: "missed", outcome: { netR: 2 } })
      .success,
  ).toBe(false);
});

test("keeps a refuted forecast independent of activation and execution", () => {
  const review = {
    status: "not-activated",
    activationReason: "invalidated",
    forecast: "refuted",
    execution: "followed",
  };
  expect(planReviewSchema.parse(review)).toEqual(review);
  expect(
    planReviewSchema.safeParse({ ...review, execution: "missed" }).success,
  ).toBe(false);
  expect(
    planReviewSchema.safeParse({ ...review, activationReason: undefined })
      .success,
  ).toBe(false);
  expect(
    planReviewSchema.safeParse({
      status: "activated",
      scenario: { result: "win", netR: -1 },
    }).success,
  ).toBe(false);
  expect(
    planReviewSchema.safeParse({
      status: "activated",
      scenario: { result: "breakeven", netR: 0 },
    }).success,
  ).toBe(true);
});

const openedAt = "2026-11-19T12:00:00Z";
const closedAt = "2026-11-20T12:00:00Z";
const later = "2026-11-22T08:00:00Z";
function plan(number: number, review: Plan["review"]): Plan {
  return {
    id: `0a047d28-0555-4dfb-b1fb-${String(number).padStart(12, "0")}`,
    revision: 1,
    createdAt: openedAt,
    updatedAt: closedAt,
    setup,
    review,
  };
}
function missed(number: number, netR: number, at = closedAt) {
  return plan(number, { status: "missed", outcome: { netR, closedAt: at } });
}
const trade: Trade = {
  id: "2a047d28-0555-4dfb-b1fb-acfea3c1e577",
  symbol: "EURUSD",
  direction: "long",
  openedAt,
  closedAt,
  profit: 55,
  commission: -5,
  swap: 0,
  risk: 25,
  notes: "",
};

test("compares real and missed results chronologically and avoids double-counting links", () => {
  const linkedClosed = missed(5, 20);
  const linkedOpen = missed(6, -20);
  const data = comparePlanPerformance({
    plans: [
      plan(1, { status: "worked" }),
      plan(2, { status: "failed", reason: "Stopped out" }),
      missed(3, -1, later),
      missed(4, 3),
      linkedClosed,
      linkedOpen,
      plan(7, { status: "missed", outcome: null }),
      plan(8, { status: "waiting" }),
    ],
    positions: [
      {
        id: "1a047d28-0555-4dfb-b1fb-acfea3c1e577",
        revision: 1,
        symbol: trade.symbol,
        direction: trade.direction,
        openedAt,
        risk: null,
        notes: "",
        planId: linkedOpen.id,
      },
    ],
    trades: [
      { ...trade, planId: linkedClosed.id },
      { ...trade, risk: null },
    ],
  });

  expect(data).toMatchObject({
    missedWinRate: 0.5,
    tradesWithoutRisk: 1,
    linkedMisses: 2,
    assessedMisses: 2,
    realized: 2,
    missed: 2,
    scenario: 4,
    points: [
      { timestamp: Date.parse(closedAt), realized: 2, scenario: 5 },
      { timestamp: Date.parse(later), realized: 2, scenario: 4 },
    ],
  });
});

test("leaves win rates undefined until there are outcomes", () => {
  expect(
    comparePlanPerformance({
      plans: [plan(1, { status: "in-progress" })],
      positions: [],
      trades: [],
    }),
  ).toMatchObject({ missedWinRate: null, points: [] });
});

test("values missed trades in the same currency while excluding links outside the selected period", () => {
  const withRisk = plan(10, {
    status: "missed",
    outcome: { closedAt, netR: -1.5, risk: 20 },
  });
  const linked = plan(11, {
    status: "missed",
    outcome: { closedAt, netR: 3, risk: 40 },
  });
  const withoutRisk = missed(12, 2);
  const data = comparePlanPerformance(
    {
      plans: [withRisk, linked, withoutRisk],
      trades: [
        { ...trade, risk: null, profit: 25 },
        { ...trade, closedAt: later, planId: linked.id },
      ],
      positions: [],
    },
    { start: Date.parse(closedAt), end: Date.parse(later) },
  );
  expect(data).toMatchObject({
    linkedMisses: 1,
    tradesWithoutRisk: 1,
    missesWithoutRisk: 1,
    assessedMisses: 2,
    realized: 0,
    scenario: 0.5,
    cash: {
      realized: 20,
      missed: -30,
      scenario: -10,
      points: [
        { timestamp: Date.parse(closedAt), realized: 20, scenario: -10 },
      ],
    },
  });
});

test("retains legacy outcomes without treating a status label as evidence of a valid entry", () => {
  const plans = [
    ...Array.from({ length: 10 }, (_, index) =>
      plan(index + 1, { status: "worked" }),
    ),
    plan(11, { status: "worked-without-entry", outcome: null }),
    plan(12, {
      status: "worked-without-entry",
      outcome: { closedAt, netR: 2, risk: 25 },
    }),
    ...Array.from({ length: 3 }, (_, index) =>
      plan(index + 13, { status: "failed", reason: "Invalidation" }),
    ),
    ...Array.from({ length: 5 }, (_, index) =>
      plan(index + 16, { status: "waiting" }),
    ),
  ];
  expect(
    comparePlanPerformance({ plans, trades: [], positions: [] }),
  ).toMatchObject({
    realized: 0,
    assessedMisses: 1,
    missed: 2,
    cash: { realized: 0, missed: 50 },
  });
  expect(summarizePlanReviews(plans)).toMatchObject({
    legacy: 15,
    reviewed: 0,
    activation: { assessed: 0, rate: null },
    scenario: { assessed: 0, winRate: null },
  });
});

test("counts six wins over twelve resolved entries and twelve activations over twenty reviewed plans", () => {
  const results = [
    ...Array.from({ length: 6 }, () => "win" as const),
    ...Array.from({ length: 4 }, () => "loss" as const),
    "breakeven",
    "breakeven",
  ] as const;
  const plans = [
    ...results.map((result, index) =>
      plan(index + 1, {
        status: "activated",
        scenario: { result },
        execution: index === 0 ? "missed" : "followed",
        forecast: index === 0 ? "confirmed" : undefined,
      }),
    ),
    ...Array.from({ length: 8 }, (_, index) =>
      plan(index + 13, {
        status: "not-activated",
        activationReason: index === 0 ? "invalidated" : "no-trigger",
        execution: "followed",
        forecast: index === 0 ? "refuted" : undefined,
      }),
    ),
  ];
  expect(summarizePlanReviews(plans)).toMatchObject({
    reviewed: 20,
    activation: { activated: 12, notActivated: 8, assessed: 20, rate: 0.6 },
    scenario: { win: 6, loss: 4, breakeven: 2, assessed: 12, winRate: 0.5 },
    forecast: { confirmed: 1, refuted: 1, accuracy: 0.5 },
    execution: { followed: 19, missed: 1, adherence: 0.95, mistakes: 0 },
  });
});

test("reports unknowns separately and excludes voided plans from review rates", () => {
  const voided = {
    ...plan(4, { status: "activated", scenario: { result: "win" } }),
    events: [
      { kind: "void", id: crypto.randomUUID(), at: later, reason: "Replaced" },
    ] as const,
  };
  expect(
    summarizePlanReviews([
      plan(1, {
        status: "activated",
        execution: "deviated",
        mistake: "Entered early",
      }),
      plan(2, { status: "undetermined" }),
      plan(3, { status: "in-progress" }),
      { ...voided, events: [...voided.events] },
    ]),
  ).toMatchObject({
    reviewed: 2,
    voided: 1,
    activation: { activated: 1, unclear: 1, assessed: 1, rate: 1 },
    scenario: { win: 0, unknown: 1, assessed: 0, winRate: null },
    execution: { deviated: 1, adherence: 0, mistakes: 1 },
  });
});

test("scores a wrong direction as a refuted forecast without adding a scenario loss or realized R", () => {
  const noEntry = {
    status: PLAN_STATUS.NOT_ACTIVATED,
    activationReason: PLAN_ACTIVATION_REASON.NO_TRIGGER,
  } as const;
  const wrongDirection = {
    ...noEntry,
    forecast: PLAN_FORECAST.WRONG_DIRECTION,
  };
  expect(planReviewSchema.parse(wrongDirection)).toEqual(wrongDirection);

  const plans = [
    plan(1, wrongDirection),
    plan(2, noEntry),
    plan(3, {
      status: PLAN_STATUS.ACTIVATED,
      scenario: { result: PLAN_SCENARIO_RESULT.LOSS, netR: -1 },
    }),
    plan(4, { ...noEntry, forecast: PLAN_FORECAST.CONFIRMED }),
  ];
  expect(summarizePlanReviews(plans)).toMatchObject({
    activation: { activated: 1, notActivated: 3 },
    forecast: { confirmed: 1, refuted: 1, assessed: 2, accuracy: 0.5 },
    scenario: { loss: 1, assessed: 1, winRate: 0 },
  });
  expect(
    comparePlanPerformance({ plans, positions: [], trades: [] }),
  ).toMatchObject({
    realized: 0,
    cash: { realized: 0 },
  });
});

test("uses a structured missed scenario in the estimate and keeps actual P&L separate", () => {
  const skipped = plan(1, {
    status: "activated",
    scenario: { result: "win", netR: 2, closedAt, risk: 25 },
    execution: "missed",
  });
  const followed = plan(2, {
    status: "activated",
    scenario: { result: "win", netR: 2, closedAt },
    execution: "followed",
  });
  const trades = [
    { ...trade, profit: 0, commission: -25, planId: followed.id },
  ];
  const source = { plans: [skipped, followed], positions: [], trades };
  expect(summarizePlanReviews(source.plans).scenario.winRate).toBe(1);
  expect(comparePlanPerformance(source)).toMatchObject({
    realized: -1,
    missed: 2,
    scenario: 1,
    assessedMisses: 1,
    cash: { realized: -25, missed: 50 },
  });
});
