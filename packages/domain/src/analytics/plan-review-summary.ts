import {
  PLAN_EXECUTION,
  PLAN_FORECAST,
  PLAN_SCENARIO_RESULT,
  PLAN_STATUS,
  PLAN_STATUSES,
} from "../plans/constants.ts";
import { getPlanVoiding } from "../plans/plan-lifecycle.ts";
import {
  isLegacyPlanReview,
  isStructuredPlanReview,
} from "../plans/plan-review.ts";
import type { Plan, PlanStatus } from "../plans/types.ts";

function fraction(numerator: number, denominator: number) {
  return denominator ? numerator / denominator : null;
}

export function summarizePlanReviews(plans: readonly Plan[]) {
  const statuses = Object.fromEntries(
    PLAN_STATUSES.map((status) => [status, 0]),
  ) as Record<PlanStatus, number>;
  const results = {
    [PLAN_SCENARIO_RESULT.WIN]: 0,
    [PLAN_SCENARIO_RESULT.LOSS]: 0,
    [PLAN_SCENARIO_RESULT.BREAKEVEN]: 0,
  };
  const forecasts = {
    [PLAN_FORECAST.CONFIRMED]: 0,
    [PLAN_FORECAST.REFUTED]: 0,
  };
  const executions = {
    [PLAN_EXECUTION.FOLLOWED]: 0,
    [PLAN_EXECUTION.MISSED]: 0,
    [PLAN_EXECUTION.DEVIATED]: 0,
  };
  let voided = 0;
  let legacy = 0;
  let mistakes = 0;

  for (const plan of plans) {
    if (getPlanVoiding(plan)) {
      voided++;
      continue;
    }
    const { review } = plan;
    statuses[review.status]++;
    if (isLegacyPlanReview(review)) legacy++;
    if (!isStructuredPlanReview(review)) continue;

    const forecast =
      review.forecast === PLAN_FORECAST.WRONG_DIRECTION
        ? PLAN_FORECAST.REFUTED
        : review.forecast;
    if (forecast) forecasts[forecast]++;
    if (review.execution) executions[review.execution]++;
    if (review.mistake) mistakes++;
    if (review.status === PLAN_STATUS.ACTIVATED && review.scenario)
      results[review.scenario.result]++;
  }

  const activated = statuses[PLAN_STATUS.ACTIVATED];
  const notActivated = statuses[PLAN_STATUS.NOT_ACTIVATED];
  const unclear = statuses[PLAN_STATUS.UNDETERMINED];
  const activationAssessed = activated + notActivated;
  const scenarioAssessed = results.win + results.loss + results.breakeven;
  const forecastAssessed = forecasts.confirmed + forecasts.refuted;
  const executionAssessed =
    executions.followed + executions.missed + executions.deviated;
  return {
    statuses,
    voided,
    legacy,
    reviewed: activationAssessed + unclear,
    activation: {
      activated,
      notActivated,
      unclear,
      assessed: activationAssessed,
      rate: fraction(activated, activationAssessed),
    },
    scenario: {
      ...results,
      unknown: activated - scenarioAssessed,
      assessed: scenarioAssessed,
      winRate: fraction(results.win, scenarioAssessed),
    },
    forecast: {
      ...forecasts,
      assessed: forecastAssessed,
      accuracy: fraction(forecasts.confirmed, forecastAssessed),
    },
    execution: {
      ...executions,
      assessed: executionAssessed,
      adherence: fraction(executions.followed, executionAssessed),
      mistakes,
    },
  };
}
