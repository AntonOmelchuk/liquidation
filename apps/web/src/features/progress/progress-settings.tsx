import {
  GOAL,
  GOALS,
  PROGRESS_ROUTINE,
} from "@liquidation/domain/progress/constants";
import type { ProgressInput } from "@liquidation/domain/progress/types";
import {
  MAX_TRADE_RISK_PERCENT,
  TRADE_RISK_PERCENT_STEP,
  TRADE_TAG_LIMITS,
} from "@liquidation/domain/trades/constants";
import { TASK_TEXT_LIMIT } from "@liquidation/domain/workspace/constants";
import { useId, useState } from "react";
import type { FormEvent } from "react";
import { useLocale } from "../../shared/messages.ts";
import { CheckboxField } from "../../shared/ui/checkbox-field.tsx";
import { Panel } from "../../shared/ui/layout.tsx";
import { formText } from "../workspace/form.ts";
import {
  WorkspaceFeedback,
  WorkspaceSaveButton,
} from "../workspace/workspace-feedback.tsx";
import { useProgressMessages } from "./messages.ts";
import { defaultRoutine } from "./routine-template.ts";
import { useProgressSave } from "./use-progress-save.ts";

export function ProgressSettings({
  config,
  revision,
  mistakes,
  onClose,
}: {
  config: ProgressInput;
  revision?: number;
  mistakes: readonly string[];
  onClose: () => void;
}) {
  const { t, language } = useLocale();
  const m = useProgressMessages();
  const { save, status, saving } = useProgressSave(revision);
  const [initial] = useState(config);
  const suggestions = useId();
  const defaults = defaultRoutine(language);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const start = formText(data, "start");
    const risk = formText(data, "riskLimit");
    const goals = { ...initial.goals };
    for (const goal of GOALS) {
      goals[goal] = {
        enabled: data.has(goal + "-enabled"),
        target: Number(data.get(goal + "-target")),
      };
    }
    const routine = { ...initial.routine };
    for (const item of PROGRESS_ROUTINE)
      routine[item] = formText(data, item + "-routine");
    if (
      await save({
        ...initial,
        start: start + "-01",
        goals,
        routine,
        riskLimit: risk ? Number(risk) : undefined,
        mistake: formText(data, "mistake") || undefined,
      })
    )
      onClose();
  }

  return (
    <Panel title={m.configure}>
      <form className="layout" onSubmit={(event) => void submit(event)}>
        <fieldset className="progress-fields" disabled={saving}>
          <label>
            {m.roadmapStart}
            <input
              type="month"
              name="start"
              defaultValue={initial.start.slice(0, 7)}
              required
            />
          </label>
          <label>
            {m.riskLimit}
            <input
              type="number"
              name="riskLimit"
              min={TRADE_RISK_PERCENT_STEP}
              max={MAX_TRADE_RISK_PERCENT}
              step={TRADE_RISK_PERCENT_STEP}
              defaultValue={initial.riskLimit}
            />
            <small>{m.riskLimitHelp}</small>
          </label>
          {GOALS.map((goal) => (
            <div className="progress-goal-setting" key={goal}>
              <strong>{m.goalNames[goal]}</strong>
              <CheckboxField
                name={goal + "-enabled"}
                defaultChecked={initial.goals[goal].enabled}
              >
                {m.enabled}
              </CheckboxField>
              <label>
                {m.target}
                {goal === GOAL.MISTAKE ? "" : " (%)"}
                <input
                  name={goal + "-target"}
                  type="number"
                  min={1}
                  max={100}
                  step={1}
                  required
                  defaultValue={initial.goals[goal].target}
                />
              </label>
              {goal === GOAL.MISTAKE && (
                <label>
                  {m.mistakeTag}
                  <input
                    name="mistake"
                    list={suggestions}
                    maxLength={TRADE_TAG_LIMITS.mistake}
                    defaultValue={initial.mistake}
                  />
                  <datalist id={suggestions}>
                    {mistakes.map((mistake) => (
                      <option key={mistake} value={mistake} />
                    ))}
                  </datalist>
                </label>
              )}
            </div>
          ))}
        </fieldset>
        <fieldset className="progress-fields" disabled={saving}>
          <legend>{m.dailyRoutine}</legend>
          {PROGRESS_ROUTINE.map((item) => (
            <label key={item}>
              {defaults[item]}
              <input
                name={item + "-routine"}
                maxLength={TASK_TEXT_LIMIT}
                defaultValue={initial.routine[item]}
              />
            </label>
          ))}
        </fieldset>
        <WorkspaceFeedback status={status} />
        <div className="workspace-actions">
          <WorkspaceSaveButton saving={saving} />
          <button
            type="button"
            className="secondary"
            disabled={saving}
            onClick={onClose}
          >
            {t.cancel}
          </button>
        </div>
      </form>
    </Panel>
  );
}
