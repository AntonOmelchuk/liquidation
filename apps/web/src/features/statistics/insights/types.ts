import type {
  InsightAction,
  InsightRule,
  TradeFactor,
  TradeInsight,
  TradeStatistics,
} from "@liquidation/domain/analytics/types";
import type { Trade } from "@liquidation/domain/trades/types";
import type { FactorLabel } from "../types.ts";
import type { INSIGHT_COLUMN } from "./constants.ts";

export type InsightColumn =
  (typeof INSIGHT_COLUMN)[keyof typeof INSIGHT_COLUMN];
export type InsightScenario = { action: InsightAction; rules: InsightRule[] };
export type InsightReportProps = {
  trades: readonly Trade[];
  labelFor: FactorLabel;
};
export type InsightTableProps<
  Record extends { id: string },
  Factor extends TradeFactor,
> = {
  rows: readonly (Omit<TradeInsight, "records"> & {
    records: readonly Record[];
    factor: Factor;
  })[];
  action: InsightAction;
  labelFor: (factor: Factor, key: string) => string;
  onSimulate: (scenario: InsightScenario) => void;
  measure: (records: readonly Record[]) => TradeStatistics;
  resultLabel?: string;
};
