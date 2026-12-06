import type {
  DailyThought,
  MarketReview,
  MissedTrade,
  Preparation,
  PreparationPeriod,
  WeeklyWatchlist,
  WatchItem,
} from "@liquidation/domain/workspace/types";
import type { ScreenshotDraft } from "../../../shared/screenshots/types.ts";
import type { ReactNode } from "react";
import type {
  MissedGrouping,
  TradeStatistics,
} from "@liquidation/domain/analytics/types";
import type { DateRange } from "../../../shared/analytics/types.ts";
import type { DAILY_THOUGHT_TABS } from "./constants.ts";

export type DailyThoughtTab = (typeof DAILY_THOUGHT_TABS)[number];
export type DailyThoughtTabsProps = { available: boolean; children: ReactNode };

export type PeriodThoughtsPanelProps = {
  period: PreparationPeriod;
  day: string;
  onPeriodChange: (period: PreparationPeriod) => void;
  onDayChange?: (day: string) => void;
};
export type PeriodThoughtsEditorProps = {
  period: PreparationPeriod;
  start: string;
  preparation?: Preparation;
  legacy?: DailyThought;
  onClose: () => void;
};
export type WatchDraft = Omit<WatchItem, "screenshotIds"> & {
  images: ScreenshotDraft[];
};
export type WatchlistEditorProps = {
  week: string;
  entry?: WeeklyWatchlist;
  onClose: (saved?: boolean) => void;
};
export type WatchItemEditorProps = {
  week: string;
  item: WatchDraft;
  focusNotes: boolean;
  onChange: (next: WatchDraft) => void;
  onRemove: () => void;
  disabled: boolean;
};
export type MissedTradesPanelProps = {
  from?: string;
  through?: string;
  initialDay?: string;
};
export type MissedEditorProps = {
  entry?: MissedTrade;
  marketReview?: MarketReview;
  initialDay?: string;
  onClose: (savedId?: string) => void;
};

export type MissedTradesTableProps = {
  records: readonly MissedTrade[];
  executed: ReadonlySet<string>;
  showContext?: boolean;
};
export type MissedFilters = Partial<Record<MissedGrouping, string>>;
export type MissedFactorLabels = (
  factor: MissedGrouping,
  key: string,
) => string;
export type MissedFilterProps = {
  records: readonly MissedTrade[];
  dates: DateRange;
  filters: MissedFilters;
  labelFor: MissedFactorLabels;
  factorName: (factor: MissedGrouping) => string;
  onDates: (dates: DateRange) => void;
  onFilter: (factor: MissedGrouping, value: string | undefined) => void;
  onReset: () => void;
};
export type MissedGroupRow = {
  key: string;
  records: readonly MissedTrade[];
  metrics: TradeStatistics;
};
export type MissedGroupTableProps = {
  title: string;
  rows: readonly MissedGroupRow[];
  measure: (records: readonly MissedTrade[]) => TradeStatistics;
  labelFor: (key: string) => string;
  resultLabel: string;
  selected: string | null;
  onSelect: (key: string | null) => void;
  compact?: boolean;
  totals: MissedGroupRow;
};
