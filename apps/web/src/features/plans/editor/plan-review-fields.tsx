import {
  PLAN_ACTIVATION_REASON,
  PLAN_ASSESSED_STATUSES,
  PLAN_EXECUTION,
  PLAN_FORECAST,
  PLAN_REVIEW_STATUSES,
  PLAN_SCENARIO_RESULT,
  PLAN_STATUS,
  PLAN_TEXT_LIMIT,
} from "@liquidation/domain/plans/constants";
import { isPlanOpportunityStatus } from "@liquidation/domain/plans/plan-lifecycle";
import {
  isLegacyPlanReview,
  isStructuredPlanReview,
} from "@liquidation/domain/plans/plan-review";
import type { PlanStatus } from "@liquidation/domain/plans/types";
import { useId, useState } from "react";
import { isoToLocalDateTime } from "../../../shared/format.ts";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { usePlanMessages } from "../messages.ts";
import type {
  PlanReviewFieldsProps,
  PlanScenarioFieldsProps,
} from "./types.ts";

function ScenarioFields({
  estimate,
  showRisk,
  legacy,
}: PlanScenarioFieldsProps) {
  const p = usePlanMessages();
  const hintId = useId();
  return (
    <>
      <p className="wide plan-field-hint" id={hintId}>
        {legacy
          ? p.missedHint
          : showRisk
            ? p.scenarioMissedHint
            : p.scenarioHint}
      </p>
      <label>
        {legacy ? p.missedNetR : p.scenarioNetR}
        <input
          name="missedNetR"
          type="number"
          step="any"
          aria-describedby={hintId}
          defaultValue={estimate?.netR}
        />
      </label>
      <label>
        {legacy ? p.missedDate : p.scenarioDate}
        <input
          name="missedDate"
          type="datetime-local"
          aria-describedby={hintId}
          defaultValue={
            estimate?.closedAt ? isoToLocalDateTime(estimate.closedAt) : ""
          }
        />
      </label>
      {showRisk && (
        <label>
          {p.missedRisk}
          <input
            name="missedRisk"
            type="number"
            step="0.01"
            min="0.01"
            max="1000000000"
            defaultValue={estimate?.risk}
          />
        </label>
      )}
    </>
  );
}

export function PlanReviewFields({
  review,
  forecastCriteria,
}: PlanReviewFieldsProps) {
  const p = usePlanMessages();
  const existing = isStructuredPlanReview(review) ? review : undefined;
  const scenario =
    review.status === PLAN_STATUS.ACTIVATED ? review.scenario : undefined;
  const legacyOutcome =
    "outcome" in review ? (review.outcome ?? undefined) : undefined;
  const legacy = isLegacyPlanReview(review);
  const statuses = legacy
    ? [...PLAN_REVIEW_STATUSES, review.status]
    : PLAN_REVIEW_STATUSES;
  const [status, setStatus] = useState<PlanStatus>(review.status);
  const [result, setResult] = useState(scenario?.result ?? "");
  const [execution, setExecution] = useState(existing?.execution ?? "");
  const activated = status === PLAN_STATUS.ACTIVATED;
  const assessed = PLAN_ASSESSED_STATUSES.some((value) => value === status);
  const executions = Object.values(PLAN_EXECUTION).filter(
    (value) => activated || value !== PLAN_EXECUTION.MISSED,
  );

  return (
    <>
      <SelectField
        label={p.status}
        name="status"
        value={status}
        onChange={(event) => {
          const next = statuses.find(
            (value) => value === event.currentTarget.value,
          );
          if (next) setStatus(next);
        }}
      >
        {statuses.map((value) => (
          <option key={value} value={value}>
            {p[value]}
          </option>
        ))}
      </SelectField>
      {assessed && !legacy && (
        <p className="wide plan-field-hint">{p.reviewStatusHint}</p>
      )}
      {legacy && <p className="wide plan-field-hint">{p.legacyReviewHint}</p>}
      {status === PLAN_STATUS.FAILED && (
        <label className="wide">
          {p.reason}
          <textarea
            name="reason"
            required
            rows={3}
            maxLength={PLAN_TEXT_LIMIT}
            defaultValue={
              review.status === PLAN_STATUS.FAILED ? review.reason : ""
            }
          />
        </label>
      )}
      {isPlanOpportunityStatus(status) && (
        <ScenarioFields key={status} estimate={legacyOutcome} showRisk legacy />
      )}
      {status === PLAN_STATUS.NOT_ACTIVATED && (
        <SelectField
          label={p.activationReason}
          name="activationReason"
          required
          defaultValue={
            review.status === PLAN_STATUS.NOT_ACTIVATED
              ? review.activationReason
              : ""
          }
        >
          <option value="" disabled>
            {p.chooseActivationReason}
          </option>
          {Object.values(PLAN_ACTIVATION_REASON).map((value) => (
            <option key={value} value={value}>
              {p.activationReasons[value]}
            </option>
          ))}
        </SelectField>
      )}
      {activated && (
        <SelectField
          label={p.scenarioResult}
          name="scenarioResult"
          value={result}
          onChange={(event) => {
            const next = Object.values(PLAN_SCENARIO_RESULT).find(
              (value) => value === event.currentTarget.value,
            );
            setResult(next ?? "");
          }}
        >
          <option value="">{p.unknownResult}</option>
          {Object.values(PLAN_SCENARIO_RESULT).map((value) => (
            <option key={value} value={value}>
              {p.scenarioResults[value]}
            </option>
          ))}
        </SelectField>
      )}
      {assessed && (
        <>
          {forecastCriteria && (
            <div className="wide plan-review-criteria">
              <strong>{p.forecastCriteria}</strong>
              <p className="plan-prose">{forecastCriteria}</p>
            </div>
          )}
          <SelectField
            label={p.forecastVerdict}
            name="forecast"
            defaultValue={existing?.forecast ?? ""}
          >
            <option value="">{p.unknownResult}</option>
            {Object.values(PLAN_FORECAST).map((value) => (
              <option key={value} value={value}>
                {p.forecastVerdicts[value]}
              </option>
            ))}
          </SelectField>
          <SelectField
            label={p.executionVerdict}
            name="execution"
            value={
              activated || execution !== PLAN_EXECUTION.MISSED ? execution : ""
            }
            onChange={(event) => {
              const next = executions.find(
                (value) => value === event.currentTarget.value,
              );
              setExecution(next ?? "");
            }}
          >
            <option value="">{p.unknownResult}</option>
            {executions.map((value) => (
              <option key={value} value={value}>
                {p.executionVerdicts[value]}
              </option>
            ))}
          </SelectField>
          {activated && result && (
            <ScenarioFields
              estimate={scenario ?? legacyOutcome}
              showRisk={execution === PLAN_EXECUTION.MISSED}
            />
          )}
          <label className="wide">
            {p.mistakeNote}
            <textarea
              name="mistake"
              rows={2}
              maxLength={PLAN_TEXT_LIMIT}
              defaultValue={existing?.mistake}
            />
          </label>
        </>
      )}
    </>
  );
}
