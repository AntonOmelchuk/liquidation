import {
  PLAN_EXECUTION,
  PLAN_FORECAST,
  PLAN_STATUS,
} from "@liquidation/domain/plans/constants";
import { EMPTY_VALUE } from "../../../shared/constants.ts";
import { useLocale } from "../../../shared/messages.ts";
import { MetricBar } from "../../../shared/ui/metric-bar.tsx";
import { MetricCard, MetricGrid } from "../../../shared/ui/metric-card.tsx";
import { METRIC_TONE } from "../../../shared/ui/metric-constants.ts";
import { metricParts } from "../../../shared/ui/metric-parts.ts";
import {
  MetricDistribution,
  MetricGauge,
  MetricLegend,
} from "../../../shared/ui/metric-visuals.tsx";
import { usePlanMessages } from "../messages.ts";
import type { PlanOverviewCardsProps } from "./types.ts";

export function PlanOverviewCards({
  review,
  performance,
  totalPlans,
  executed,
}: PlanOverviewCardsProps) {
  const { format } = useLocale();
  const p = usePlanMessages();
  const count = (value: number) => format.integer.format(value);
  const sample = (wins: number, assessed: number) =>
    count(wins) + "/" + count(assessed);
  const rate = (value: number | null) =>
    value === null ? EMPTY_VALUE : format.percentage.format(value);
  const {
    activation,
    scenario,
    forecast,
    execution,
    statuses,
    legacy,
    voided,
  } = review;
  const coverage = metricParts(format.integer, [
    [METRIC_TONE.ACCENT, p.reviewed, review.reviewed],
    [
      METRIC_TONE.MUTED,
      p.unreviewed,
      statuses[PLAN_STATUS.WAITING] + statuses[PLAN_STATUS.IN_PROGRESS],
    ],
    [METRIC_TONE.CAUTION, p.legacyReviews, legacy],
    [METRIC_TONE.NEUTRAL, p.voided, voided],
  ]).filter(({ value }) => value > 0);
  const activationParts = metricParts(format.integer, [
    [METRIC_TONE.ACCENT, p[PLAN_STATUS.ACTIVATED], activation.activated],
    [
      METRIC_TONE.NEUTRAL,
      p[PLAN_STATUS.NOT_ACTIVATED],
      activation.notActivated,
    ],
  ]);
  const scenarioParts = metricParts(format.integer, [
    [METRIC_TONE.POSITIVE, p.wins, scenario.win],
    [METRIC_TONE.NEUTRAL, p.flat, scenario.breakeven],
    [METRIC_TONE.NEGATIVE, p.losses, scenario.loss],
  ]);
  const forecastParts = metricParts(format.integer, [
    [
      METRIC_TONE.POSITIVE,
      p.forecastVerdicts[PLAN_FORECAST.CONFIRMED],
      forecast.confirmed,
    ],
    [
      METRIC_TONE.NEGATIVE,
      p.forecastVerdicts[PLAN_FORECAST.REFUTED],
      forecast.refuted,
    ],
  ]);
  const executionParts = metricParts(format.integer, [
    [
      METRIC_TONE.POSITIVE,
      p.executionVerdicts[PLAN_EXECUTION.FOLLOWED],
      execution.followed,
    ],
    [
      METRIC_TONE.CAUTION,
      p.executionVerdicts[PLAN_EXECUTION.MISSED],
      execution.missed,
    ],
    [
      METRIC_TONE.NEGATIVE,
      p.executionVerdicts[PLAN_EXECUTION.DEVIATED],
      execution.deviated,
    ],
  ]);
  const profitable = executed.filter(({ net }) => net > 0).length;
  const flat = executed.filter(({ net }) => net === 0).length;
  const actual = metricParts(format.integer, [
    [METRIC_TONE.POSITIVE, p.profitablePlans, profitable],
    [METRIC_TONE.NEUTRAL, p.flatPlans, flat],
    [METRIC_TONE.NEGATIVE, p.losingPlans, executed.length - profitable - flat],
  ]);
  const definitions = [
    [p.activationRate, p.activationRateHint],
    [p.scenarioWinRate, p.scenarioWinRateHint],
    [p.forecastAccuracy, p.forecastAccuracyHint],
    [p.executionAdherence, p.executionAdherenceHint],
  ];

  return (
    <>
      <MetricGrid>
        <MetricCard
          label={p.allPlans}
          value={count(totalPlans)}
          icon="LAYERS"
          tone={METRIC_TONE.NEUTRAL}
          detail={
            coverage.length > 0 && (
              <>
                <div>
                  {p.reviewed} · {sample(review.reviewed, totalPlans - voided)}
                </div>
                {legacy > 0 && (
                  <div>
                    {p.legacyReviews} · {count(legacy)}
                  </div>
                )}
                <MetricDistribution parts={coverage} />
              </>
            )
          }
        />
        <MetricCard
          label={p.activationRate}
          value={rate(activation.rate)}
          icon="TARGET"
          detail={
            <>
              <span>{sample(activation.activated, activation.assessed)}</span>
              {activation.unclear > 0 && (
                <div>
                  {p[PLAN_STATUS.UNDETERMINED]} · {count(activation.unclear)}
                </div>
              )}
            </>
          }
        >
          <MetricGauge parts={activationParts} semicircle />
        </MetricCard>
        <MetricCard
          label={p.scenarioWinRate}
          value={rate(scenario.winRate)}
          icon="TREND"
          featured
          detail={
            <>
              <span>{sample(scenario.win, scenario.assessed)}</span>
              {scenario.assessed > 0 && <MetricLegend parts={scenarioParts} />}
              {scenario.unknown > 0 && (
                <div>
                  {p.unknownScenarios} · {count(scenario.unknown)}
                </div>
              )}
            </>
          }
        >
          <MetricGauge parts={scenarioParts} />
        </MetricCard>
        <MetricCard
          label={p.forecastAccuracy}
          value={rate(forecast.accuracy)}
          icon="ACTIVITY"
          detail={sample(forecast.confirmed, forecast.assessed)}
        >
          <MetricGauge parts={forecastParts} semicircle />
        </MetricCard>
        <MetricCard
          label={p.executionAdherence}
          value={rate(execution.adherence)}
          icon="CHECKLIST"
          detail={
            <>
              <span>{sample(execution.followed, execution.assessed)}</span>
              {execution.assessed > 0 && (
                <MetricLegend parts={executionParts} />
              )}
              {execution.mistakes > 0 && (
                <div>
                  {p.mistakesRecorded} · {count(execution.mistakes)}
                </div>
              )}
            </>
          }
        >
          <MetricGauge parts={executionParts} semicircle />
        </MetricCard>
        <MetricCard
          label={p.executionWinRate}
          value={rate(executed.length ? profitable / executed.length : null)}
          icon="ACTIVITY"
          detail={executed.length > 0 && <MetricLegend parts={actual} />}
        >
          <MetricGauge parts={actual} semicircle />
        </MetricCard>
        <MetricCard
          label={p.missedWinRate}
          value={rate(performance.missedWinRate)}
          icon="CLOCK"
          tone={
            performance.assessedMisses
              ? METRIC_TONE.CAUTION
              : METRIC_TONE.NEUTRAL
          }
          detail={
            performance.missedWinRate !== null && (
              <>
                <span>
                  {p.assessed} · {count(performance.assessedMisses)}
                </span>
                <MetricBar
                  segments={[
                    {
                      tone: METRIC_TONE.CAUTION,
                      ratio: performance.missedWinRate,
                    },
                  ]}
                />
              </>
            )
          }
        />
      </MetricGrid>
      <details className="plan-metric-definitions">
        <summary>{p.metricDefinitions}</summary>
        <dl>
          {definitions.map(([label, definition]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{definition}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}
