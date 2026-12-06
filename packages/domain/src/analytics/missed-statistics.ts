import { localDay } from "../workspace/period.ts";
import { isBreakevenReviewReason } from "../workspace/planning.ts";
import type { MissedTrade } from "../workspace/types.ts";
import {
  HOURS_IN_MS,
  MARKET_REVIEW_FACTOR,
  MISSED_REASON_FACTOR,
  SCENARIO_UNIT,
  TRADE_FACTOR,
  TRADE_OUTCOME,
} from "./constants.ts";
import { statisticsPeriodKey } from "./period-statistics.ts";
import { estimatedMissedCents } from "./plan-performance.ts";
import { holdingBucket, tradeContextKey } from "./trade-factors.ts";
import { resultStatistics } from "./trade-statistics.ts";
import type {
  MissedGrouping,
  PerformanceResult,
  ScenarioUnit,
  StatisticsPeriod,
} from "./types.ts";

export function missedOpportunities(records: readonly MissedTrade[]) {
  return records.filter(({ reason }) => !isBreakevenReviewReason(reason));
}

export function missedResults(
  records: readonly MissedTrade[],
  executed: ReadonlySet<string>,
): PerformanceResult[] {
  return missedOpportunities(records).flatMap(
    ({ id, missedAt, outcome, planId }) => {
      if (!outcome || (planId && executed.has(planId))) return [];
      return [
        {
          id,
          openedAt: missedAt,
          closedAt: outcome.closedAt,
          signValue: outcome.netR,
          cashCents: estimatedMissedCents(outcome),
          r: outcome.netR,
        },
      ];
    },
  );
}

export function missedPerformance(
  records: readonly MissedTrade[],
  executed: ReadonlySet<string>,
  unit: ScenarioUnit,
) {
  return resultStatistics(missedResults(records, executed), unit);
}

export function missedFactorKey(miss: MissedTrade, factor: MissedGrouping) {
  switch (factor) {
    case MISSED_REASON_FACTOR:
      return miss.reason;
    case MARKET_REVIEW_FACTOR:
      return miss.marketReviewId ?? "";
    case TRADE_FACTOR.WEEKDAY:
      return String(new Date(miss.missedAt).getDay() || 7);
    case TRADE_FACTOR.HOUR:
      return String(new Date(miss.missedAt).getHours()).padStart(2, "0");
    case TRADE_FACTOR.MONTH:
      return localDay(miss.missedAt).slice(5, 7);
    case TRADE_FACTOR.YEAR:
      return localDay(miss.missedAt).slice(0, 4);
    case TRADE_FACTOR.DURATION:
      return miss.outcome
        ? holdingBucket(
            (Date.parse(miss.outcome.closedAt) - Date.parse(miss.missedAt)) /
              HOURS_IN_MS,
          )
        : "";
    case TRADE_FACTOR.OUTCOME: {
      const r = miss.outcome?.netR;
      if (r === undefined) return "";
      return r > 0
        ? TRADE_OUTCOME.WIN
        : r < 0
          ? TRADE_OUTCOME.LOSS
          : TRADE_OUTCOME.FLAT;
    }
    default:
      return tradeContextKey(miss, factor);
  }
}

export function missedStatistics(
  records: readonly MissedTrade[],
  executed: ReadonlySet<string>,
) {
  const opportunities = missedOpportunities(records);
  const stats = missedPerformance(opportunities, executed, SCENARIO_UNIT.CASH);
  return {
    count: opportunities.length,
    assessed: stats.count,
    withCash: stats.countWithValue,
    winRate: stats.winRate,
    averageR: stats.expectancyR,
    netR: stats.totalR,
    cash: stats.countWithValue ? Math.round(stats.net * 100) : null,
  };
}

export function missedBreakdown(
  records: readonly MissedTrade[],
  factor: MissedGrouping,
  executed: ReadonlySet<string>,
  unit: ScenarioUnit = SCENARIO_UNIT.CASH,
) {
  const groups = Map.groupBy(missedOpportunities(records), (miss) =>
    missedFactorKey(miss, factor),
  );
  return [...groups]
    .map(([key, entries]) => ({
      key,
      records: entries,
      ...missedStatistics(entries, executed),
      metrics: missedPerformance(entries, executed, unit),
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function missedPeriods(
  records: readonly MissedTrade[],
  period: StatisticsPeriod,
  executed: ReadonlySet<string>,
  unit: ScenarioUnit,
) {
  const groups = Map.groupBy(missedOpportunities(records), ({ missedAt }) =>
    statisticsPeriodKey(localDay(missedAt), period),
  );
  return [...groups]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, entries]) => ({
      key,
      records: entries,
      metrics: missedPerformance(entries, executed, unit),
    }));
}
