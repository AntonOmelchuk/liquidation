import {
  PLAN_ACTIVATION_REASON,
  PLAN_FORECAST,
  PLAN_SCENARIO_RESULT,
  PLAN_STATUS,
} from "@liquidation/domain/plans/constants";
import {
  getPlanNarrative,
  getPlanVoiding,
} from "@liquidation/domain/plans/plan-lifecycle";
import { isStructuredPlanReview } from "@liquidation/domain/plans/plan-review";
import type { PlanReview } from "@liquidation/domain/plans/types";
import type {
  PlanNarrativeLabelProps,
  PlanScenarioValueProps,
  PlanSpanProps,
  PlanStatusChipProps,
} from "./types.ts";

import { EMPTY_VALUE } from "../../../shared/constants.ts";
import { DateText } from "../../../shared/ui/date-text.tsx";
import { useLocale } from "../../../shared/messages.ts";
import { DirectionBadge } from "../../../shared/ui/direction-badge.tsx";
import { usePlanMessages } from "../messages.ts";
import "./plan-status.css";

export function PlanStatusChip({ plan, compact = false }: PlanStatusChipProps) {
  const { format } = useLocale();
  const p = usePlanMessages();
  const { review } = plan;
  const voiding = getPlanVoiding(plan);
  return (
    <div className="plan-state">
      <span className="plan-status" data-status={review.status}>
        {p[review.status]}
      </span>
      {voiding && (
        <span className="plan-status" data-status={PLAN_STATUS.FAILED}>
          {p.voided}
        </span>
      )}
      {!compact && review.status === PLAN_STATUS.FAILED && (
        <small className="plan-status-detail">{review.reason}</small>
      )}
      {!compact && "outcome" in review && (
        <small className="plan-status-detail">
          {review.outcome
            ? `${format.money.format(review.outcome.netR)} R`
            : p.pendingMiss}
        </small>
      )}
    </div>
  );
}

export function PlanScenarioValue({ scenario }: PlanScenarioValueProps) {
  const { format } = useLocale();
  const p = usePlanMessages();
  if (!scenario) return <span>{p.unknownResult}</span>;
  const label = p.scenarioResults[scenario.result];
  return (
    <span
      className="plan-scenario-outcome"
      data-result={scenario.result}
      title={label}
    >
      {scenario.netR === undefined
        ? label
        : format.money.format(scenario.netR) + " R"}
    </span>
  );
}

export function PlanOutcomeValue({ review }: { review: PlanReview }) {
  const p = usePlanMessages();
  const scenario =
    review.status === PLAN_STATUS.ACTIVATED ? review.scenario : undefined;
  const noEntry =
    review.status === PLAN_STATUS.NOT_ACTIVATED
      ? review.activationReason
      : undefined;
  const wrongDirection =
    isStructuredPlanReview(review) &&
    review.forecast === PLAN_FORECAST.WRONG_DIRECTION;
  const failed =
    review.status === PLAN_STATUS.FAILED ||
    noEntry === PLAN_ACTIVATION_REASON.INVALIDATED ||
    scenario?.result === PLAN_SCENARIO_RESULT.LOSS;
  const label = wrongDirection
    ? p.forecastVerdicts[PLAN_FORECAST.WRONG_DIRECTION]
    : failed
      ? p.failed
      : noEntry && p.activationReasons[noEntry];

  if (!label)
    return review.status === PLAN_STATUS.ACTIVATED ? (
      <PlanScenarioValue scenario={scenario} />
    ) : (
      EMPTY_VALUE
    );

  return (
    <div className="plan-outcome">
      <span
        className="plan-status"
        data-status={
          wrongDirection
            ? undefined
            : failed
              ? PLAN_STATUS.FAILED
              : PLAN_STATUS.NOT_ACTIVATED
        }
        data-forecast={
          wrongDirection ? PLAN_FORECAST.WRONG_DIRECTION : undefined
        }
        title={review.status === PLAN_STATUS.FAILED ? review.reason : undefined}
      >
        {label}
      </span>
      {scenario && (wrongDirection || scenario.netR !== undefined) && (
        <PlanScenarioValue scenario={scenario} />
      )}
    </div>
  );
}

export function PlanSpan({ setup, compact = false }: PlanSpanProps) {
  const p = usePlanMessages();
  const { startsOn, endsOn } = setup;
  if (!startsOn) {
    return compact ? (
      <span title={p.noPeriod}>{EMPTY_VALUE}</span>
    ) : (
      <span>{p.noPeriod}</span>
    );
  }

  return (
    <span className="plan-dates">
      <DateText value={startsOn} />
      {endsOn && endsOn !== startsOn && (
        <>
          {" "}
          – <DateText value={endsOn} />
        </>
      )}
    </span>
  );
}

export function PlanNarrativeLabel({ setup }: PlanNarrativeLabelProps) {
  const p = usePlanMessages();
  const narrative = getPlanNarrative(setup);
  return <DirectionBadge direction={narrative}>{p[narrative]}</DirectionBadge>;
}
