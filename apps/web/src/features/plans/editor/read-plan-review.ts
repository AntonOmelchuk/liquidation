import { PLAN_STATUS } from "@liquidation/domain/plans/constants";
import { isPlanOpportunityStatus } from "@liquidation/domain/plans/plan-lifecycle";
import type { PlanReview } from "@liquidation/domain/plans/types";
import { localDateTimeToIso } from "../../../shared/format.ts";
import type { PlanScenarioEstimate } from "./types.ts";

export function optionalNumber(value: FormDataEntryValue | null) {
  return value ? Number(value) : undefined;
}

function readEstimate(data: FormData, existing?: PlanScenarioEstimate) {
  const time = data.get("missedDate");
  const netR = optionalNumber(data.get("missedNetR"));
  const risk = optionalNumber(data.get("missedRisk"));
  return {
    closedAt: time ? localDateTimeToIso(time, existing?.closedAt) : undefined,
    netR,
    risk,
  };
}

export function readPlanReview(data: FormData, review?: PlanReview) {
  const status = data.get("status");
  if (status === PLAN_STATUS.FAILED)
    return { status, reason: data.get("reason") };

  const legacyOutcome =
    review && "outcome" in review ? (review.outcome ?? undefined) : undefined;
  if (isPlanOpportunityStatus(status)) {
    const estimate = readEstimate(data, legacyOutcome);
    return {
      status,
      outcome: Object.values(estimate).some((value) => value !== undefined)
        ? estimate
        : null,
    };
  }
  const assessment = {
    forecast: data.get("forecast") || undefined,
    execution: data.get("execution") || undefined,
    mistake: String(data.get("mistake") ?? "").trim() || undefined,
  };
  if (status === PLAN_STATUS.ACTIVATED) {
    const result = data.get("scenarioResult");
    const estimate =
      review?.status === PLAN_STATUS.ACTIVATED
        ? review.scenario
        : legacyOutcome;
    return {
      status,
      ...assessment,
      scenario: result
        ? { result, ...readEstimate(data, estimate) }
        : undefined,
    };
  }
  if (status === PLAN_STATUS.NOT_ACTIVATED)
    return {
      status,
      ...assessment,
      activationReason: data.get("activationReason"),
    };
  if (status === PLAN_STATUS.UNDETERMINED) return { status, ...assessment };
  return { status };
}
