import { completedMilestone } from "@liquidation/domain/progress/analytics";
import {
  PROGRESS_NOTE_LIMIT,
  PROGRESS_STAGES,
  PROGRESS_TASK_LIMIT,
  PROGRESS_TITLE_LIMIT,
} from "@liquidation/domain/progress/constants";
import type { ProgressInput } from "@liquidation/domain/progress/types";
import { calendarDate, shiftMonth } from "@liquidation/domain/workspace/period";
import { useState } from "react";
import type { FormEvent } from "react";
import { LOCALES } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import { CheckboxField } from "../../shared/ui/checkbox-field.tsx";
import { ICON_ACTION } from "../../shared/ui/constants.ts";
import { IconAction } from "../../shared/ui/icon-action.tsx";
import { Panel } from "../../shared/ui/layout.tsx";
import { formText } from "../workspace/form.ts";
import { useWorkspaceMessages } from "../workspace/messages.ts";
import {
  WorkspaceFeedback,
  WorkspaceSaveButton,
} from "../workspace/workspace-feedback.tsx";
import { useProgressMessages } from "./messages.ts";
import { useProgressSave } from "./use-progress-save.ts";

function MilestoneEditor({
  config,
  revision,
  index,
  onClose,
}: {
  config: ProgressInput;
  revision?: number;
  index: number;
  onClose: () => void;
}) {
  const { t } = useLocale();
  const m = useProgressMessages();
  const workspace = useWorkspaceMessages();
  const { save, status, saving } = useProgressSave(revision);
  const [initial] = useState(config);
  const stage = initial.milestones[index];
  const [tasks, setTasks] = useState(stage.tasks);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const milestone = {
      focus: formText(data, "focus"),
      outcome: formText(data, "outcome"),
      evidence: formText(data, "evidence"),
      href: formText(data, "href") || undefined,
      tasks,
    };
    if (
      await save({
        ...initial,
        milestones: initial.milestones.with(index, milestone),
      })
    )
      onClose();
  }

  return (
    <form className="layout" onSubmit={(event) => void submit(event)}>
      <fieldset className="progress-milestone-fields" disabled={saving}>
        <label>
          {m.focus}
          <input
            name="focus"
            required
            maxLength={PROGRESS_TITLE_LIMIT}
            defaultValue={stage.focus}
          />
        </label>
        <label>
          {m.expectedOutcome}
          <textarea
            name="outcome"
            rows={2}
            required
            maxLength={PROGRESS_NOTE_LIMIT}
            defaultValue={stage.outcome}
          />
        </label>
        <div className="progress-task-editor">
          <strong>{m.tasks}</strong>
          {tasks.map((task, index) => (
            <div key={index} className="progress-task">
              <CheckboxField
                aria-label={m.completedFocus + " · " + m.taskLabel(index + 1)}
                checked={task.done}
                onChange={(event) =>
                  setTasks(
                    tasks.with(index, {
                      ...task,
                      done: event.currentTarget.checked,
                    }),
                  )
                }
              />
              <input
                aria-label={m.taskLabel(index + 1)}
                required
                maxLength={PROGRESS_TITLE_LIMIT}
                value={task.text}
                onChange={(event) =>
                  setTasks(
                    tasks.with(index, {
                      ...task,
                      text: event.currentTarget.value,
                    }),
                  )
                }
              />
              <IconAction
                icon={ICON_ACTION.DELETE}
                label={workspace.remove + " · " + m.taskLabel(index + 1)}
                disabled={tasks.length <= 1}
                onClick={() =>
                  setTasks(tasks.filter((_, position) => position !== index))
                }
              />
            </div>
          ))}
          <button
            className="secondary"
            type="button"
            disabled={tasks.length >= PROGRESS_TASK_LIMIT}
            onClick={() => setTasks([...tasks, { text: "", done: false }])}
          >
            {m.addTask}
          </button>
        </div>
        <label>
          {m.evidence}
          <textarea
            name="evidence"
            rows={3}
            maxLength={PROGRESS_NOTE_LIMIT}
            defaultValue={stage.evidence}
          />
          <small>{m.evidenceHelp}</small>
        </label>
        <label>
          {m.recordLink}
          <input
            name="href"
            placeholder="#playbooks"
            maxLength={240}
            defaultValue={stage.href}
          />
        </label>
      </fieldset>
      <WorkspaceFeedback status={status} />
      <div className="workspace-actions">
        <WorkspaceSaveButton saving={saving} />
        <button
          type="button"
          className="secondary"
          onClick={onClose}
          disabled={saving}
        >
          {t.cancel}
        </button>
      </div>
    </form>
  );
}

export function Roadmap({
  config,
  revision,
  today,
  month,
}: {
  config: ProgressInput;
  revision?: number;
  today: string;
  month?: string;
}) {
  const { language } = useLocale();
  const m = useProgressMessages();
  const [selected, setSelected] = useState<number>();
  const [editIndex, setEditIndex] = useState<number>();
  const editing = editIndex !== undefined;
  const dates = config.milestones.map((_, index) =>
    shiftMonth(config.start.slice(0, 7), index),
  );
  const active = dates.indexOf(today.slice(0, 7));
  const period = month ? dates.indexOf(month) : active;
  const current =
    editIndex ?? selected ?? Math.max(0, period >= 0 ? period : active);
  const stage = config.milestones[current];
  const completed = config.milestones.filter(completedMilestone).length;
  const monthFormat = new Intl.DateTimeFormat(LOCALES[language], {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return (
    <Panel title={m.roadmap} detail={completed + " / " + PROGRESS_STAGES}>
      <progress
        className="progress-meter"
        aria-label={m.roadmap}
        value={completed}
        max={PROGRESS_STAGES}
      />
      <div className="progress-roadmap">
        <div
          className="progress-stage-picker"
          aria-label={m.roadmap}
          role="group"
        >
          {dates.map((date, index) => (
            <button
              type="button"
              className="secondary"
              key={date}
              aria-pressed={current === index}
              data-complete={
                completedMilestone(config.milestones[index]) || undefined
              }
              disabled={editing}
              onClick={() => setSelected(index)}
            >
              {monthFormat.format(calendarDate(date + "-01"))}
              {completedMilestone(config.milestones[index]) && (
                <small>{m.completedFocus}</small>
              )}
            </button>
          ))}
        </div>
        <div className="layout progress-stage">
          <div className="progress-stage-heading">
            <div>
              <small>
                {current === active
                  ? m.currentFocus
                  : m.stage + " " + (current + 1)}
              </small>
              <h3>{stage.focus}</h3>
            </div>
            {!editing && (
              <IconAction
                icon={ICON_ACTION.EDIT}
                label={m.editStage}
                onClick={() => setEditIndex(current)}
              />
            )}
          </div>
          {editing ? (
            <MilestoneEditor
              config={config}
              revision={revision}
              index={current}
              onClose={() => setEditIndex(undefined)}
            />
          ) : (
            <>
              <div>
                <strong>{m.expectedOutcome}</strong>
                <p className="record-prose">{stage.outcome}</p>
              </div>
              <ul className="progress-stage-tasks">
                {stage.tasks.map(({ text, done }, index) => (
                  <li key={index} data-done={done}>
                    <span aria-hidden="true">{done ? "✓" : "○"}</span>
                    <span className="visually-hidden">
                      {done ? m.met : m.unassessed}
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
              {stage.evidence && (
                <div>
                  <strong>{m.evidence}</strong>
                  <p className="record-prose">{stage.evidence}</p>
                </div>
              )}
              {stage.href && (
                <a className="record-link" href={stage.href}>
                  {m.openRecord} →
                </a>
              )}
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
