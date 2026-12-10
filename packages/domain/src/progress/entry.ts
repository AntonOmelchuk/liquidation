import { localDay } from "../workspace/period.ts";
import type { SessionAnalysis } from "../workspace/types.ts";

export function conditionAtEntry(
  analyses: readonly SessionAnalysis[],
  symbol: string,
  openedAt: string,
) {
  if (!openedAt || !symbol) return undefined;
  const day = localDay(openedAt);
  const entry = Date.parse(openedAt);
  return analyses
    .filter(
      (analysis) =>
        analysis.symbol === symbol &&
        analysis.day === day &&
        analysis.marketCondition &&
        analysis.marketConditionAt &&
        Date.parse(analysis.marketConditionAt) <= entry,
    )
    .sort((a, b) =>
      (b.marketConditionAt ?? "").localeCompare(a.marketConditionAt ?? ""),
    )[0];
}
