import { netCents, realizedR } from "../trades/trade.ts";
import type { Trade } from "../trades/types.ts";
import { HOURS_IN_MS, SCENARIO_UNIT } from "./constants.ts";
import type { PerformanceResult, ScenarioUnit } from "./types.ts";

const mean = (values: readonly number[]) =>
  values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;

function duration(records: readonly PerformanceResult[]) {
  const hours = records
    .map(
      ({ openedAt, closedAt }) =>
        (Date.parse(closedAt) - Date.parse(openedAt)) / HOURS_IN_MS,
    )
    .sort((a, b) => a - b);
  const middle = Math.floor(hours.length / 2);
  return {
    mean: mean(hours),
    median:
      hours.length % 2
        ? hours[middle]
        : mean(hours.slice(Math.max(0, middle - 1), middle + 1)),
  };
}

export function tradeResult(trade: Trade): PerformanceResult {
  const cashCents = netCents(trade);
  return {
    id: trade.id,
    openedAt: trade.openedAt,
    closedAt: trade.closedAt,
    signValue: cashCents,
    cashCents,
    r: realizedR(trade),
  };
}

export function resultStatistics(
  records: readonly PerformanceResult[],
  unit: ScenarioUnit = SCENARIO_UNIT.CASH,
) {
  const cash = unit === SCENARIO_UNIT.CASH;
  const scale = cash ? 100 : 1;
  const ordered = records
    .map((record) => ({
      record,
      at: Date.parse(record.closedAt),
      amount: cash ? record.cashCents : record.r,
    }))
    .sort(
      (a, b) =>
        a.at - b.at ||
        Date.parse(a.record.openedAt) - Date.parse(b.record.openedAt) ||
        a.record.id.localeCompare(b.record.id),
    );
  const wins = ordered.filter(({ record }) => record.signValue > 0);
  const losses = ordered.filter(({ record }) => record.signValue < 0);
  const winningAmounts = wins.flatMap(({ amount }) =>
    amount === null ? [] : [amount],
  );
  const losingAmounts = losses.flatMap(({ amount }) =>
    amount === null ? [] : [amount],
  );
  const gain = winningAmounts.reduce((total, amount) => total + amount, 0);
  const loss = losingAmounts.reduce((total, amount) => total - amount, 0);
  const resultsR = ordered.flatMap(({ record }) =>
    record.r === null ? [] : [record.r],
  );
  const countWithValue = ordered.filter(({ amount }) => amount !== null).length;
  const averageWin = winningAmounts.length
    ? gain / winningAmounts.length / scale
    : null;
  const averageLoss = losingAmounts.length
    ? -loss / losingAmounts.length / scale
    : null;

  let equity = 0;
  let peak = 0;
  let drawdown = 0;
  let lowest = 0;
  let winRun = 0;
  let lossRun = 0;
  let longestWin = 0;
  let longestLoss = 0;
  for (const [index, { at, record, amount }] of ordered.entries()) {
    winRun = record.signValue > 0 ? winRun + 1 : 0;
    lossRun = record.signValue < 0 ? lossRun + 1 : 0;
    longestWin = Math.max(longestWin, winRun);
    longestLoss = Math.max(longestLoss, lossRun);

    equity += amount ?? 0;
    // Measure each timestamp after its simultaneous outcomes settle.
    if (ordered[index + 1]?.at === at) continue;
    peak = Math.max(peak, equity);
    drawdown = Math.max(drawdown, peak - equity);
    lowest = Math.min(lowest, equity);
  }

  return {
    count: records.length,
    countWithValue,
    net: (gain - loss) / scale,
    wins: wins.length,
    losses: losses.length,
    winningPnl: gain / scale,
    losingPnl: loss / scale,
    winRate: records.length ? wins.length / records.length : null,
    profitFactor: loss ? gain / loss : gain ? Infinity : null,
    averageWin,
    averageLoss,
    payoff:
      averageWin !== null && averageLoss !== null && averageLoss !== 0
        ? averageWin / -averageLoss
        : null,
    expectancy: countWithValue ? (gain - loss) / scale / countWithValue : null,
    expectancyR: mean(resultsR),
    totalR: resultsR.length
      ? resultsR.reduce((total, value) => total + value, 0)
      : null,
    countWithRisk: resultsR.length,
    longestWin,
    longestLoss,
    maxDrawdown: drawdown / scale,
    lowestPnl: lowest / scale,
    flat: records.length - wins.length - losses.length,
    duration: duration(records),
    winningDuration: duration(wins.map(({ record }) => record)),
    losingDuration: duration(losses.map(({ record }) => record)),
  };
}

export function tradeStatistics(trades: readonly Trade[]) {
  return resultStatistics(trades.map(tradeResult));
}
