import type { Trade } from "../trades/types.ts";
import { localDay, periodBounds } from "../workspace/period.ts";
import { STAT_PERIOD } from "./constants.ts";
import { tradeStatistics } from "./trade-statistics.ts";
import type { StatisticsPeriod } from "./types.ts";

export function statisticsPeriodKey(day: string, period: StatisticsPeriod) {
  return period === STAT_PERIOD.YEAR
    ? day.slice(0, 4)
    : periodBounds(period, day).start;
}

export function periodStatistics(
  trades: readonly Trade[],
  period: StatisticsPeriod,
  dayAt = localDay,
) {
  const groups = Map.groupBy(trades, (trade) =>
    statisticsPeriodKey(dayAt(trade.closedAt), period),
  );
  return [...groups]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, records]) => ({
      key,
      records,
      metrics: tradeStatistics(records),
    }));
}
