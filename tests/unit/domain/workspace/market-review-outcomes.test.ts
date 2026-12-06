import {
  marketReviewOutcomeStats,
  marketReviewOutcomesSchema,
} from "@liquidation/domain/workspace/market-review";
import { expect, test } from "vitest";

test("counts all reviewed outcomes and includes break-even trades in win rate", () => {
  expect(marketReviewOutcomeStats({ tp: 6, sl: 3, be: 1 })).toEqual({
    total: 10,
    winRate: 0.6,
  });
  expect(marketReviewOutcomeStats({ tp: 0, sl: 0, be: 2 })).toEqual({
    total: 2,
    winRate: 0,
  });
  expect(marketReviewOutcomeStats({ tp: 0, sl: 0, be: 0 })).toEqual({
    total: 0,
    winRate: null,
  });
});

test("accepts only nonnegative whole counts with a safe total", () => {
  expect(
    marketReviewOutcomesSchema.safeParse({ tp: 0, sl: 2, be: 0 }).success,
  ).toBe(true);
  for (const tp of [-1, 0.5, Number.MAX_SAFE_INTEGER]) {
    expect(
      marketReviewOutcomesSchema.safeParse({ tp, sl: 2, be: 0 }).success,
    ).toBe(false);
  }
});
