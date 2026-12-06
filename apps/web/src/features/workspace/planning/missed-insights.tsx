import {
  INSIGHT_ACTION,
  INSIGHT_FACTORS,
  INSIGHT_MIN_SAMPLE,
} from "@liquidation/domain/analytics/constants";
import { missedBreakdown } from "@liquidation/domain/analytics/missed-statistics";
import type {
  ScenarioUnit,
  TradeFactor,
  TradeStatistics,
} from "@liquidation/domain/analytics/types";
import type { MissedTrade } from "@liquidation/domain/workspace/types";
import { useMemo, useState } from "react";
import { EMPTY_VALUE, FILTER_ALL } from "../../../shared/constants.ts";
import { numericTone } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { CheckboxField } from "../../../shared/ui/checkbox-field.tsx";
import { Panel } from "../../../shared/ui/layout.tsx";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { InsightTable } from "../../statistics/insights/insight-table.tsx";
import { useInsightMessages } from "../../statistics/insights/messages.ts";
import type { InsightScenario } from "../../statistics/insights/types.ts";
import { useStatisticsMessages } from "../../statistics/messages.ts";
import { PerformanceComparison } from "../reports/comparison-table.tsx";
import { usePlanningMessages } from "./messages.ts";
import { MissedTradesTable } from "./missed-trades-table.tsx";
import type { MissedFactorLabels } from "./types.ts";

export function MissedInsights({
  records,
  executed,
  unit,
  measure,
  labelFor,
  resultLabel,
}: {
  records: readonly MissedTrade[];
  executed: ReadonlySet<string>;
  unit: ScenarioUnit;
  measure: (records: readonly MissedTrade[]) => TradeStatistics;
  labelFor: MissedFactorLabels;
  resultLabel: string;
}) {
  const { t, format } = useLocale();
  const m = usePlanningMessages();
  const s = useStatisticsMessages();
  const insight = useInsightMessages();
  const [factor, setFactor] = useState<TradeFactor>();
  const [enough, setEnough] = useState(false);
  const [scenario, setScenario] = useState<InsightScenario>();
  const rows = useMemo(
    () =>
      INSIGHT_FACTORS.flatMap((factor) =>
        missedBreakdown(records, factor, executed, unit)
          .filter((group) => group.key && group.metrics.net !== 0)
          .map(({ key, records, metrics }) => ({
            key,
            factor,
            records,
            metrics,
            sufficient: metrics.countWithValue >= INSIGHT_MIN_SAMPLE,
          })),
      ),
    [records, executed, unit],
  );
  const current = measure(records);
  const comparable = rows.filter(
    (row) =>
      row.sufficient && row.metrics.countWithValue < current.countWithValue,
  );
  const ranked = comparable.toSorted(
    (a, b) => (b.metrics.expectancy ?? 0) - (a.metrics.expectancy ?? 0),
  );
  const strongest = ranked.find((row) => row.metrics.net > 0);
  const weakest = ranked.findLast((row) => row.metrics.net < 0);
  const matching = rows.filter(
    (row) => (!factor || row.factor === factor) && (!enough || row.sufficient),
  );
  const selectedIds =
    scenario &&
    new Set(
      rows
        .filter((row) =>
          scenario.rules.some(
            ({ factor, key }) => row.factor === factor && row.key === key,
          ),
        )
        .flatMap((row) => row.records.map(({ id }) => id)),
    );
  const retained = selectedIds
    ? records.filter(
        (record) =>
          selectedIds.has(record.id) ===
          (scenario?.action === INSIGHT_ACTION.INCLUDE),
      )
    : undefined;

  function finding(title: string, row: (typeof rows)[number] | undefined) {
    return (
      <article className="insight-finding">
        <h3>{title}</h3>
        {row ? (
          <>
            <strong>
              {s[row.factor]} · {labelFor(row.factor, row.key)}
            </strong>
            <span className={numericTone(row.metrics.expectancy ?? 0)}>
              {s.expectancy} ·{" "}
              {row.metrics.expectancy === null
                ? EMPTY_VALUE
                : format.money.format(row.metrics.expectancy)}
            </span>
            <small>
              {row.metrics.countWithValue} · {m.beAssessed}
            </small>
          </>
        ) : (
          <p>{insight.lackSample}</p>
        )}
      </article>
    );
  }

  return (
    <div className="layout insight-report">
      <Panel title={m.missedInsights}>
        <p className="analytics-hint">{m.missedInsightsHint}</p>
        <div className="insight-findings">
          {finding(insight.strongest, strongest)}
          {finding(insight.weakest, weakest)}
        </div>
        <div className="insight-toolbar">
          <SelectField
            label={insight.factor}
            value={factor ?? FILTER_ALL}
            onChange={(event) => {
              setFactor(
                INSIGHT_FACTORS.find(
                  (key) => key === event.currentTarget.value,
                ),
              );
              setScenario(undefined);
            }}
          >
            <option value={FILTER_ALL}>{insight.all}</option>
            {INSIGHT_FACTORS.map((key) => (
              <option key={key} value={key}>
                {s[key]}
              </option>
            ))}
          </SelectField>
          <CheckboxField
            checked={enough}
            onChange={(event) => setEnough(event.currentTarget.checked)}
          >
            {insight.onlySufficient}
          </CheckboxField>
        </div>
      </Panel>
      <InsightTable
        rows={matching.filter((row) => row.metrics.net > 0)}
        action={INSIGHT_ACTION.INCLUDE}
        labelFor={labelFor}
        onSimulate={setScenario}
        measure={measure}
        resultLabel={resultLabel}
      />
      <InsightTable
        rows={matching.filter((row) => row.metrics.net < 0)}
        action={INSIGHT_ACTION.EXCLUDE}
        labelFor={labelFor}
        onSimulate={setScenario}
        measure={measure}
        resultLabel={resultLabel}
      />
      {retained && scenario && (
        <Panel
          title={insight.scenario}
          detail={
            <button
              className="secondary"
              type="button"
              onClick={() => setScenario(undefined)}
            >
              {t.close}
            </button>
          }
        >
          <ul className="insight-rule-list">
            {scenario.rules.map(({ factor, key }) => {
              const row = rows.find(
                (item) => item.factor === factor && item.key === key,
              );
              return (
                row && (
                  <li key={JSON.stringify([factor, key])}>
                    {s[factor]} · {labelFor(row.factor, key)}
                  </li>
                )
              );
            })}
          </ul>
          <PerformanceComparison
            current={measure(retained)}
            previous={current}
            currentLabel={insight.simulated}
            previousLabel={m.missedBaseScenario}
            resultLabel={resultLabel}
            drawdownLabel={m.missedDrawdown}
            showChange
          />
          <details className="analytics-more">
            <summary>
              {insight.kept} · {retained.length}
            </summary>
            <MissedTradesTable
              records={retained}
              executed={executed}
              showContext
            />
          </details>
          <p className="analytics-hint">{insight.limitation}</p>
        </Panel>
      )}
    </div>
  );
}
