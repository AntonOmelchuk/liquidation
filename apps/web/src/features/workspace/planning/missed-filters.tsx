import {
  MARKET_REVIEW_FACTOR,
  MISSED_REASON_FACTOR,
  TRADE_FACTOR,
} from "@liquidation/domain/analytics/constants";
import { missedFactorKey } from "@liquidation/domain/analytics/missed-statistics";
import type { MissedGrouping } from "@liquidation/domain/analytics/types";
import { useId } from "react";
import { invalidDateRange } from "../../../shared/analytics/date-range.ts";
import {
  AnalyticsSelect,
  DateRangeFields,
} from "../../../shared/analytics/filter-fields.tsx";
import { LOCALES } from "../../../shared/constants.ts";
import { useLocale } from "../../../shared/messages.ts";
import { DateText } from "../../../shared/ui/date-text.tsx";
import { Panel } from "../../../shared/ui/layout.tsx";
import { FACTOR_SECTIONS } from "../../statistics/constants.ts";
import { useStatisticsMessages } from "../../statistics/messages.ts";
import { usePlanningMessages } from "./messages.ts";
import type { MissedFilterProps } from "./types.ts";

const sections = {
  execution: [
    MISSED_REASON_FACTOR,
    TRADE_FACTOR.OUTCOME,
    TRADE_FACTOR.SIDE,
    TRADE_FACTOR.ENTRY_TYPE,
    TRADE_FACTOR.LIMIT_ENTRY_TEST,
  ],
  timing: FACTOR_SECTIONS.timing,
  strategy: [...FACTOR_SECTIONS.strategy, MARKET_REVIEW_FACTOR],
} as const;

export function MissedFiltersPanel({
  records,
  dates,
  filters,
  labelFor,
  factorName,
  onDates,
  onFilter,
  onReset,
}: MissedFilterProps) {
  const { t, language } = useLocale();
  const m = usePlanningMessages();
  const s = useStatisticsMessages();
  const hint = useId();
  const invalid = invalidDateRange(dates);
  const keys = (Object.keys(filters) as MissedGrouping[]).filter(
    (factor) => filters[factor] !== undefined,
  );
  const active = Boolean(keys.length || dates.from || dates.through);
  const collator = new Intl.Collator(LOCALES[language], { numeric: true });

  function filter(factor: MissedGrouping) {
    const options = [
      ...new Set(records.map((record) => missedFactorKey(record, factor))),
    ]
      .map((key) => ({ key, label: labelFor(factor, key) }))
      .sort(
        (a, b) =>
          Number(!a.key) - Number(!b.key) || collator.compare(a.label, b.label),
      );
    return (
      <AnalyticsSelect
        key={factor}
        label={factorName(factor)}
        all={s.allValues}
        value={filters[factor]}
        options={options}
        onChange={(value) => onFilter(factor, value)}
      />
    );
  }

  return (
    <Panel
      title={s.filters}
      detail={
        active && (
          <button type="button" className="secondary" onClick={onReset}>
            {t.resetFilters}
          </button>
        )
      }
    >
      <div className="statistics-filter-primary">
        <span id={hint} className="statistics-filter-label">
          {m.missedDateRange}
        </span>
        <div className="analytics-filter-grid">
          <DateRangeFields
            range={dates}
            fromLabel={t.fromDate}
            throughLabel={t.toDate}
            invalid={invalid}
            hintId={hint}
            onChange={onDates}
          />
          {filter(TRADE_FACTOR.INSTRUMENT)}
          {filter(TRADE_FACTOR.ACCOUNT)}
        </div>
      </div>
      <div className="statistics-filter-categories">
        {Object.entries(sections).map(([section, factors]) => (
          <details className="statistics-filter-category" key={section}>
            <summary>{s[section as keyof typeof sections]}</summary>
            <div className="analytics-filter-grid">{factors.map(filter)}</div>
          </details>
        ))}
      </div>
      {active && (
        <div className="statistics-active-filters" aria-live="polite">
          {dates.from && (
            <button
              type="button"
              className="filter-chip"
              aria-label={s.removeFilter + " · " + t.fromDate}
              onClick={() => onDates({ ...dates, from: "" })}
            >
              {t.fromDate} · <DateText value={dates.from} /> ×
            </button>
          )}
          {dates.through && (
            <button
              type="button"
              className="filter-chip"
              aria-label={s.removeFilter + " · " + t.toDate}
              onClick={() => onDates({ ...dates, through: "" })}
            >
              {t.toDate} · <DateText value={dates.through} /> ×
            </button>
          )}
          {keys.map((factor) => (
            <button
              type="button"
              className="filter-chip"
              key={factor}
              onClick={() => onFilter(factor, undefined)}
            >
              {factorName(factor)} · {labelFor(factor, filters[factor] ?? "")} ×
            </button>
          ))}
        </div>
      )}
      {invalid && (
        <p role="alert" className="error">
          {t.invalidDateRange}
        </p>
      )}
    </Panel>
  );
}
