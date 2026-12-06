import {
  MARKET_REVIEW_FACTOR,
  MISSED_GROUPINGS,
  MISSED_REASON_FACTOR,
  SCENARIO_UNIT,
  TRADE_FACTOR,
} from "@liquidation/domain/analytics/constants";
import {
  missedBreakdown,
  missedFactorKey,
  missedOpportunities,
  missedPerformance,
  missedResults,
} from "@liquidation/domain/analytics/missed-statistics";
import { executedPlanIds } from "@liquidation/domain/analytics/plan-performance";
import { resultCurves } from "@liquidation/domain/analytics/trade-risk";
import type {
  MissedGrouping,
  ScenarioUnit,
} from "@liquidation/domain/analytics/types";
import { CHECKLIST_PHASE } from "@liquidation/domain/playbooks/constants";
import { adherence } from "@liquidation/domain/playbooks/playbook-performance";
import { MISSED_REASONS } from "@liquidation/domain/workspace/constants";
import { localDay } from "@liquidation/domain/workspace/period";
import type { MissedTrade } from "@liquidation/domain/workspace/types";
import { useMemo, useState } from "react";
import { EMPTY_DATES } from "../../../shared/analytics/constants.ts";
import { invalidDateRange } from "../../../shared/analytics/date-range.ts";
import { FactorButtons } from "../../../shared/analytics/factor-buttons.tsx";
import { TradeMetricCards } from "../../../shared/analytics/trade-metric-cards.tsx";
import { LOCALES } from "../../../shared/constants.ts";
import { formatCompactDay } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { Panel } from "../../../shared/ui/layout.tsx";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { useAccountOptions } from "../../accounts/account-options.ts";
import { useBacktestMessages } from "../../backtests/messages.ts";
import { useAllKnownPlaybooks } from "../../journal/data/references.ts";
import { useJournal } from "../../journal/data/store.ts";
import { useAdvancedStatisticsMessages } from "../../statistics/advanced-messages.ts";
import { createFactorLabels } from "../../statistics/breakdown/labels.ts";
import {
  OVERVIEW_SECTIONS,
  STATISTICS_VIEW,
} from "../../statistics/constants.ts";
import { useStatisticsMessages } from "../../statistics/messages.ts";
import { StatisticsFacts } from "../../statistics/statistics-summary.tsx";
import type { StatisticsView } from "../../statistics/types.ts";
import { PerformanceComparison } from "../reports/comparison-table.tsx";
import { usePlanningMessages } from "./messages.ts";
import { MissedGroupTable } from "./missed-breakdown.tsx";
import { MissedFiltersPanel } from "./missed-filters.tsx";
import { MissedInsights } from "./missed-insights.tsx";
import {
  MissedPerformancePanels,
  missedResultLabel,
} from "./missed-performance.tsx";
import { MissedTradesTable } from "./missed-trades-table.tsx";
import type { MissedFilters } from "./types.ts";

const overviewSections = {
  execution: [...OVERVIEW_SECTIONS.execution, MISSED_REASON_FACTOR],
  timing: OVERVIEW_SECTIONS.timing,
  strategy: [...OVERVIEW_SECTIONS.strategy, MARKET_REVIEW_FACTOR],
} as const;

export function MissedAnalytics() {
  const { t, language, format } = useLocale();
  const m = usePlanningMessages();
  const b = useBacktestMessages();
  const s = useStatisticsMessages();
  const a = useAdvancedStatisticsMessages();
  const { trades, positions, workspace } = useJournal();
  const records = workspace.missedTrades;
  const playbooks = useAllKnownPlaybooks();
  const accounts = useAccountOptions();
  const [dates, setDates] = useState(EMPTY_DATES);
  const [filters, setFilters] = useState<MissedFilters>({});
  const [factor, setFactor] = useState<MissedGrouping>(TRADE_FACTOR.INSTRUMENT);
  const [view, setView] = useState<StatisticsView>(STATISTICS_VIEW.OVERVIEW);
  const [unit, setUnit] = useState<ScenarioUnit>(SCENARIO_UNIT.R);
  const [selected, setSelected] = useState<{
    factor: MissedGrouping;
    key: string;
  } | null>(null);
  const executed = useMemo(
    () => executedPlanIds({ trades: trades ?? [], positions }),
    [trades, positions],
  );
  const activeFilters = (Object.keys(filters) as MissedGrouping[]).filter(
    (key) => filters[key] !== undefined,
  );
  const visible = records
    .filter((record) => {
      const day = localDay(record.missedAt);
      return (
        (!dates.from || day >= dates.from) &&
        (!dates.through || day <= dates.through) &&
        activeFilters.every(
          (key) => missedFactorKey(record, key) === filters[key],
        )
      );
    })
    .toSorted((a, b) => b.missedAt.localeCompare(a.missedAt));
  const opportunities = missedOpportunities(visible);
  const visibleIds = new Set(visible.map(({ id }) => id));
  const outside = missedOpportunities(
    records.filter(({ id }) => !visibleIds.has(id)),
  );
  const measure = (entries: readonly MissedTrade[]) =>
    missedPerformance(entries, executed, unit);
  const metrics = measure(opportunities);
  const totals = { key: "", records: opportunities, metrics };
  const curves = resultCurves(missedResults(opportunities, executed));
  const series = unit === SCENARIO_UNIT.CASH ? curves.cash : curves.multiples;
  const resultLabel = missedResultLabel(unit, m.estimatedPnl);
  const labels = createFactorLabels(
    records,
    playbooks,
    LOCALES[language],
    t,
    s,
    accounts,
  );
  const invalid = invalidDateRange(dates);

  function factorName(value: MissedGrouping) {
    if (value === MISSED_REASON_FACTOR) return m.reason;
    if (value === MARKET_REVIEW_FACTOR) return b.marketReview;
    return s[value];
  }

  function labelFor(value: MissedGrouping, key: string) {
    if (value === MISSED_REASON_FACTOR) {
      const reason = MISSED_REASONS.find((reason) => reason === key);
      return reason ? m[reason] : t.unspecified;
    }
    if (value === MARKET_REVIEW_FACTOR) {
      const review = workspace.marketReviews.find(({ id }) => id === key);
      return review
        ? [
            review.symbol,
            review.timeframe,
            formatCompactDay(review.start),
          ].join(" · ")
        : t.unspecified;
    }
    if (value === TRADE_FACTOR.OUTCOME && !key) return m.pendingOutcome;
    return labels(value, key);
  }

  function breakdown(value: MissedGrouping, compact = false) {
    const rows = missedBreakdown(opportunities, value, executed, unit);
    const group = rows.find(
      (row) => value === selected?.factor && row.key === selected.key,
    );
    return (
      <>
        <MissedGroupTable
          key={value}
          title={factorName(value)}
          rows={rows}
          totals={totals}
          measure={measure}
          labelFor={(key) => labelFor(value, key)}
          resultLabel={resultLabel}
          compact={compact}
          selected={group?.key ?? null}
          onSelect={(key) =>
            setSelected(key === null ? null : { factor: value, key })
          }
        />
        {group && (
          <section className="analytics-details">
            <div className="panel-heading">
              <h3>
                {s.selected} · {labelFor(value, group.key)}
              </h3>
              <button
                className="secondary"
                type="button"
                onClick={() => setSelected(null)}
              >
                {t.close}
              </button>
            </div>
            <MissedTradesTable
              records={group.records}
              executed={executed}
              showContext
            />
          </section>
        )}
      </>
    );
  }

  if (!records.length)
    return (
      <Panel title={m.missedTrades}>
        <p>{m.noMisses}</p>
      </Panel>
    );
  return (
    <>
      <MissedFiltersPanel
        records={records}
        dates={dates}
        filters={filters}
        labelFor={labelFor}
        factorName={factorName}
        onDates={(next) => {
          setDates(next);
          setSelected(null);
        }}
        onFilter={(key, value) => {
          setFilters((previous) => ({ ...previous, [key]: value }));
          setSelected(null);
        }}
        onReset={() => {
          setFilters({});
          setDates(EMPTY_DATES);
          setSelected(null);
        }}
      />
      {!invalid && (
        <>
          <div className="statistics-view-toolbar">
            <FactorButtons
              label={s.viewMode}
              options={Object.values(STATISTICS_VIEW).map((key) => ({
                key,
                label: s[key],
              }))}
              value={view}
              onChange={(value) => {
                setView(value);
                setSelected(null);
              }}
            />
            <SelectField
              label={s.compareUnit}
              value={unit}
              onChange={(event) =>
                setUnit(
                  event.currentTarget.value === SCENARIO_UNIT.R
                    ? SCENARIO_UNIT.R
                    : SCENARIO_UNIT.CASH,
                )
              }
            >
              <option value={SCENARIO_UNIT.R}>{s.unitR}</option>
              <option value={SCENARIO_UNIT.CASH}>{s.unitCash}</option>
            </SelectField>
            <span className="subdued" role="status">
              {format.integer.format(opportunities.length)} · {m.missedCount} /{" "}
              {format.integer.format(metrics.count)} · {m.beAssessed}
            </span>
          </div>
          <TradeMetricCards
            stats={metrics}
            values={
              series.length ? [0, ...series.map(({ value }) => value)] : []
            }
            resultLabel={resultLabel}
            countLabel={m.beAssessed}
            winLabel={m.estimatedWinRate}
            drawdownLabel={m.missedDrawdown}
            expectancyLabel={s.expectancy}
            unit={unit === SCENARIO_UNIT.R ? " R" : undefined}
          />
          <p className="analytics-hint">{m.missedAnalyticsHint}</p>
          {view === STATISTICS_VIEW.TRADES ? (
            <Panel title={m.missedTrades}>
              {visible.length ? (
                <MissedTradesTable
                  records={visible}
                  executed={executed}
                  showContext
                />
              ) : (
                <p>{t.noMatches}</p>
              )}
            </Panel>
          ) : (
            <>
              <StatisticsFacts metrics={metrics} assessedLabel={m.beAssessed} />
              {view === STATISTICS_VIEW.OVERVIEW && (
                <div className="statistics-overview">
                  {Object.entries(overviewSections).map(
                    ([section, factors]) => (
                      <section
                        className="statistics-overview-section"
                        key={section}
                      >
                        <h2 className="statistics-section-heading">
                          {s[section as keyof typeof overviewSections]}
                        </h2>
                        <div className="statistics-overview-columns">
                          {factors.map((value) => (
                            <section
                              className="panel statistics-overview-card"
                              key={value}
                              data-wide={
                                selected?.factor === value || undefined
                              }
                            >
                              <div className="panel-heading">
                                <h2>{factorName(value)}</h2>
                              </div>
                              {breakdown(value, true)}
                            </section>
                          ))}
                        </div>
                      </section>
                    ),
                  )}
                </div>
              )}
              {view === STATISTICS_VIEW.BREAKDOWN && (
                <Panel
                  title={m.missedBreakdown}
                  detail={
                    <SelectField
                      label={s.grouping}
                      value={factor}
                      onChange={(event) => {
                        const next = MISSED_GROUPINGS.find(
                          (key) => key === event.currentTarget.value,
                        );
                        if (next) {
                          setFactor(next);
                          setSelected(null);
                        }
                      }}
                    >
                      {MISSED_GROUPINGS.map((value) => (
                        <option key={value} value={value}>
                          {factorName(value)}
                        </option>
                      ))}
                    </SelectField>
                  }
                >
                  {breakdown(factor)}
                </Panel>
              )}
              {view === STATISTICS_VIEW.INSIGHTS && (
                <MissedInsights
                  key={JSON.stringify([dates, filters, unit])}
                  records={opportunities}
                  executed={executed}
                  unit={unit}
                  measure={measure}
                  labelFor={labelFor}
                  resultLabel={resultLabel}
                />
              )}
              {outside.length > 0 && opportunities.length > 0 && (
                <details className="panel analytics-more">
                  <summary>{a.comparison}</summary>
                  <PerformanceComparison
                    current={metrics}
                    previous={measure(outside)}
                    currentLabel={a.selection}
                    previousLabel={m.missedOutsideSelection}
                    resultLabel={resultLabel}
                    drawdownLabel={m.missedDrawdown}
                    entryChecks={[
                      adherence(opportunities, CHECKLIST_PHASE.ENTRY),
                      adherence(outside, CHECKLIST_PHASE.ENTRY),
                    ]}
                    showChange
                  />
                </details>
              )}
              <MissedPerformancePanels
                records={visible}
                opportunities={opportunities}
                executed={executed}
                unit={unit}
                measure={measure}
                resultLabel={resultLabel}
                curves={curves}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
