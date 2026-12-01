import { PLAN_STATUS } from "@liquidation/domain/plans/constants";
import type { StructuredPlanReview } from "@liquidation/domain/plans/types";
import { DateText } from "../../../shared/ui/date-text.tsx";
import { usePlanMessages } from "../messages.ts";
import { PlanScenarioValue } from "./plan-facts.tsx";

export function PlanReviewFacts({ review }: { review: StructuredPlanReview }) {
  const p = usePlanMessages();
  const scenario =
    review.status === PLAN_STATUS.ACTIVATED ? review.scenario : undefined;
  return (
    <>
      <dl className="plan-review-facts">
        {review.status === PLAN_STATUS.NOT_ACTIVATED && (
          <div>
            <dt>{p.activationReason}</dt>
            <dd>{p.activationReasons[review.activationReason]}</dd>
          </div>
        )}
        {review.status === PLAN_STATUS.ACTIVATED && (
          <div>
            <dt>{p.scenarioResult}</dt>
            <dd>
              <PlanScenarioValue scenario={scenario} />
            </dd>
            {scenario?.closedAt && (
              <dd>
                <DateText value={scenario.closedAt} withTime />
              </dd>
            )}
          </div>
        )}
        <div>
          <dt>{p.forecastVerdict}</dt>
          <dd>
            {review.forecast
              ? p.forecastVerdicts[review.forecast]
              : p.unknownResult}
          </dd>
        </div>
        <div>
          <dt>{p.executionVerdict}</dt>
          <dd>
            {review.execution
              ? p.executionVerdicts[review.execution]
              : p.unknownResult}
          </dd>
        </div>
      </dl>
      {review.mistake && (
        <p className="plan-prose">
          <strong>{p.mistakeNote}</strong>
          <br />
          {review.mistake}
        </p>
      )}
    </>
  );
}
