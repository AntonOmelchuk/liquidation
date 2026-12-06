import {
  SCENARIO_UNIT,
  STAT_PERIOD,
  STOP_OVERRUN_R,
} from "@liquidation/domain/analytics/constants";
import {
  missedPeriods,
  missedResults,
} from "@liquidation/domain/analytics/missed-statistics";
import {
  type resultCurves,
  riskDrawdown,
} from "@liquidation/domain/analytics/trade-risk";
import type {
  ScenarioUnit,
  StatisticsPeriod,
  TradeStatistics,
} from "@liquidation/domain/analytics/types";
import { CHECKLIST_PHASE } from "@liquidation/domain/playbooks/constants";
import {
  adherence,
  recordedRuleExceptions,
} from "@liquidation/domain/playbooks/playbook-performance";
import {
  calendarDate,
  periodBounds,
} from "@liquidation/domain/workspace/period";
import type { MissedTrade } from "@liquidation/domain/workspace/types";
import { useState } from "react";
import { SeriesChart } from "../../../shared/analytics/series-chart.tsx";
import { LOCALES } from "../../../shared/constants.ts";
import { useLocale } from "../../../shared/messages.ts";
import { Panel } from "../../../shared/ui/layout.tsx";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { useAllKnownPlaybooks } from "../../journal/data/references.ts";
import { useAdvancedStatisticsMessages } from "../../statistics/advanced-messages.ts";
import { BE_GROUP } from "../../statistics/advanced-constants.ts";
import { PriceEvidenceStatistics } from "../../statistics/evidence-statistics.tsx";
import { BreakevenReviewSummary } from "./breakeven-review-summary.tsx";
import { MISSED_R_LABEL } from "./constants.ts";
import { usePlanningMessages } from "./messages.ts";
import { MissedGroupTable } from "./missed-breakdown.tsx";
import { MissedTradesTable } from "./missed-trades-table.tsx";
import type { MissedGroupRow } from "./types.ts";

export function MissedPerformancePanels({
  records,
  opportunities,
  executed,
  unit,
  measure,
  resultLabel,
  curves,
}: {
  records: readonly MissedTrade[];
  opportunities: readonly MissedTrade[];
  executed: ReadonlySet<string>;
  unit: ScenarioUnit;
  measure: (records: readonly MissedTrade[]) => TradeStatistics;
  resultLabel: string;
  curves: ReturnType<typeof resultCurves>;
}) {
  const { t, format, language } = useLocale();
  const a = useAdvancedStatisticsMessages();
  const m = usePlanningMessages();
  const books = useAllKnownPlaybooks();
  const [period, setPeriod] = useState<StatisticsPeriod>(STAT_PERIOD.MONTH);
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const [selectedRule, setSelectedRule] = useState<string | null>(null);
  const [selectedBe, setSelectedBe] = useState<string | null>(null);
  const rows = missedPeriods(opportunities, period, executed, unit);
  const active = rows.find(({ key }) => key === selectedPeriod);
  const fall = riskDrawdown(curves.multiples);
  const results = missedResults(opportunities, executed);
  const idSet = new Set(results.map(({ id }) => id));
  const assessed = opportunities.filter(({ id }) => idSet.has(id));
  const severe = new Set(
    results.flatMap(({ id, r }) =>
      r !== null && r <= -STOP_OVERRUN_R ? [id] : [],
    ),
  );
  const entries = adherence(opportunities, CHECKLIST_PHASE.ENTRY);
  const amountWithRisk = results.filter(
    ({ cashCents }) => cashCents !== null,
  ).length;
  const totals = {
    key: "",
    records: opportunities,
    metrics: measure(opportunities),
  };
  const exceptions = books.flatMap((book) =>
    recordedRuleExceptions(book, opportunities).rows.map(({ rule, misses }) => {
      const records = misses.map(({ trade }) => trade);
      return {
        key: book.id + ":" + rule.id,
        name: rule.label + " · " + book.title,
        records,
        metrics: measure(records),
      };
    }),
  );
  const plannedBe = [BE_GROUP.MOVED, BE_GROUP.NOT_MOVED]
    .map((key) => {
      const records = opportunities.filter(
        (record) => Boolean(record.breakeven) === (key === BE_GROUP.MOVED),
      );
      return { key, records, metrics: measure(records) };
    })
    .filter(({ records }) => records.length);

  function periodLabel(key: string) {
    if (period === STAT_PERIOD.YEAR) return key;
    if (period === STAT_PERIOD.QUARTER)
      return (
        "Q" +
        (Math.floor(calendarDate(key).getUTCMonth() / 3) + 1) +
        " · " +
        key.slice(0, 4)
      );
    if (period === STAT_PERIOD.MONTH)
      return new Intl.DateTimeFormat(LOCALES[language], {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }).format(calendarDate(key));
    if (period === STAT_PERIOD.WEEK)
      return format.day.formatRange(
        calendarDate(key),
        calendarDate(periodBounds(period, key).through),
      );
    return format.day.format(calendarDate(key));
  }

  function details(group?: MissedGroupRow) {
    return (
      group && (
        <MissedTradesTable
          records={group.records}
          executed={executed}
          showContext
        />
      )
    );
  }

  return (
    <>
      <div className="analysis-chart-grid">
        <Panel
          title={m.missedCumulativeCash}
          detail={m.beAssessed + " · " + format.integer.format(amountWithRisk)}
        >
          <SeriesChart
            values={
              curves.cash.length
                ? [0, ...curves.cash.map(({ value }) => value)]
                : []
            }
            label={m.missedCumulativeCash}
            empty={m.missingRisk}
          />
        </Panel>
        <Panel
          title={m.missedCumulativeR}
          detail={m.beAssessed + " · " + format.integer.format(results.length)}
        >
          <SeriesChart
            values={
              curves.multiples.length
                ? [0, ...curves.multiples.map(({ value }) => value)]
                : []
            }
            label={m.missedCumulativeR}
            empty={t.noChart}
            unit=" R"
          />
          {results.length > 0 && (
            <dl className="statistics-facts risk-facts">
              <div>
                <dt>{m.missedDrawdownR}</dt>
                <dd>{format.money.format(fall.amount)} R</dd>
              </div>
              {fall.troughAt !== null && (
                <>
                  <div>
                    <dt>{a.peakDate}</dt>
                    <dd>
                      {fall.peakAt === null
                        ? a.initialPeak
                        : format.date.format(fall.peakAt)}
                    </dd>
                  </div>
                  <div>
                    <dt>{a.troughDate}</dt>
                    <dd>{format.date.format(fall.troughAt)}</dd>
                  </div>
                  <div>
                    <dt>{a.recovery}</dt>
                    <dd>
                      {fall.recoveredAt === null
                        ? a.notRecovered
                        : format.date.format(fall.recoveredAt)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          )}
        </Panel>
      </div>
      <details className="panel analytics-more">
        <summary>
          {a.stopOverrun} · {severe.size}
        </summary>
        {severe.size > 0 && (
          <MissedTradesTable
            records={assessed.filter(({ id }) => severe.has(id))}
            executed={executed}
            showContext
          />
        )}
      </details>
      <Panel
        title={m.missedPeriodResults}
        detail={
          <SelectField
            label={a.group}
            value={period}
            onChange={(event) => {
              const next = Object.values(STAT_PERIOD).find(
                (key) => key === event.currentTarget.value,
              );
              if (next) {
                setPeriod(next);
                setSelectedPeriod(null);
              }
            }}
          >
            {Object.values(STAT_PERIOD).map((key) => (
              <option key={key} value={key}>
                {a[key]}
              </option>
            ))}
          </SelectField>
        }
      >
        <MissedGroupTable
          key={period}
          title={a.group}
          rows={rows}
          totals={totals}
          measure={measure}
          labelFor={periodLabel}
          resultLabel={resultLabel}
          selected={selectedPeriod}
          onSelect={setSelectedPeriod}
        />
        {details(active)}
      </Panel>
      <PriceEvidenceStatistics trades={opportunities} />
      {plannedBe.some((row) => row.key === BE_GROUP.MOVED) && (
        <Panel title={a.breakeven}>
          <MissedGroupTable
            title={a.group}
            rows={plannedBe}
            totals={totals}
            measure={measure}
            labelFor={(key) => (key === BE_GROUP.MOVED ? a.moved : a.notMoved)}
            resultLabel={resultLabel}
            selected={selectedBe}
            onSelect={setSelectedBe}
          />
          {details(plannedBe.find(({ key }) => key === selectedBe))}
        </Panel>
      )}
      <Panel
        title={a.ruleDiscipline}
        detail={a.assessed + " · " + format.integer.format(entries.count)}
      >
        {entries.rate !== null && (
          <p>
            {a.clean} · {format.percentage.format(entries.rate)}
          </p>
        )}
        {exceptions.length > 0 && (
          <>
            <MissedGroupTable
              title={a.exceptions}
              rows={exceptions}
              totals={totals}
              measure={measure}
              labelFor={(key) =>
                exceptions.find((row) => row.key === key)?.name ?? key
              }
              resultLabel={resultLabel}
              selected={selectedRule}
              onSelect={setSelectedRule}
            />
            {details(exceptions.find(({ key }) => key === selectedRule))}
          </>
        )}
      </Panel>
      <BreakevenReviewSummary records={records} />
    </>
  );
}

export function missedResultLabel(unit: ScenarioUnit, cash: string) {
  return unit === SCENARIO_UNIT.CASH ? cash : MISSED_R_LABEL;
}
