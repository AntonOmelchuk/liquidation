import type { reportIndex } from "@liquidation/domain/workspace/report-index";
import type { TradeStatistics } from "@liquidation/domain/analytics/types";
import type { adherence } from "@liquidation/domain/playbooks/playbook-performance";
import type { Position, Trade } from "@liquidation/domain/trades/types";
import type { REPORT_FIELDS } from "@liquidation/domain/workspace/constants";
import type { Report, ReviewPeriod } from "@liquidation/domain/workspace/types";
import type { ReactNode } from "react";
import type { MetricBarProps } from "../../../shared/ui/types.ts";
import type { REPORT_DRAFT_FIELDS, REPORT_ICON_PATHS } from "./constants.ts";

export type ReportPageProps = {
  period?: ReviewPeriod;
  day?: string;
  recent?: boolean;
};
export type ComparisonProps = {
  current: readonly Trade[];
  previous: readonly Trade[];
  currentLabel: string;
  previousLabel?: string;
  showChange: boolean;
};
export type PerformanceComparisonProps = Omit<
  ComparisonProps,
  "current" | "previous"
> & {
  current: TradeStatistics;
  previous: TradeStatistics;
  entryChecks?: readonly [
    ReturnType<typeof adherence>,
    ReturnType<typeof adherence>,
  ];
  resultLabel?: string;
  drawdownLabel?: string;
};
export type ComparisonRow = {
  label: string;
  values: readonly [number | null, number | null];
  formatter: Intl.NumberFormat;
  signed?: boolean;
  baseline?: number;
  lowerIsBetter?: boolean;
  bars?: readonly [MetricBarProps, MetricBarProps];
};
export type ReviewIconName = keyof typeof REPORT_ICON_PATHS;
export type ReviewSubject = Position | Trade;
export type ReportTextField = (typeof REPORT_FIELDS)[number];
export type ReportDraftField = (typeof REPORT_DRAFT_FIELDS)[number];
export type ReportDraftFields = Record<ReportDraftField, string>;
export type ReportDraftImage = { id: string; local: boolean };
export type ReportDraft = {
  token?: string;
  revision?: number;
  fields: ReportDraftFields;
  assessments: Report["assessments"];
  images: ReportDraftImage[];
};
export type ReportFormProps = {
  report?: Report;
  period: ReviewPeriod;
  start: string;
  candidates: ReviewSubject[];
  dateField: ReactNode;
  dateLinks: ReactNode;
  net: number;
  tradeCount: number;
  onClose: (saved?: boolean) => void;
};
export type AssessmentFieldsProps = {
  candidates: ReviewSubject[];
  grades: Report["assessments"];
  onChange: (grades: Report["assessments"]) => void;
};
export type CardPageProps = { day?: string };
export type ReportIndexRowProps = {
  row: ReturnType<typeof reportIndex>[number]["quarter"];
};

export type PeriodInsightsProps = {
  trades: readonly Trade[];
  period: ReviewPeriod;
  start: string;
};
