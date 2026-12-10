import { GOAL } from "@liquidation/domain/progress/constants";
import type {
  ProgressMetric,
  ProgressRecord,
} from "@liquidation/domain/progress/types";
import { PERIOD } from "@liquidation/domain/workspace/constants";
import {
  positionEditHref,
  reportHref,
  tradeLinksHref,
} from "../../app/page.ts";
import { PAGE_VIEW } from "../../app/constants.ts";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { InfoTip } from "../../shared/ui/info-tip.tsx";
import { useProgressMessages } from "./messages.ts";

function RecordLink({
  record,
  weekly,
}: {
  record: ProgressRecord;
  weekly: boolean;
}) {
  const m = useProgressMessages();
  const href = weekly
    ? reportHref(PERIOD.WEEK, record.id)
    : record.open
      ? positionEditHref(record.id, PAGE_VIEW.EDIT)
      : tradeLinksHref(record.id);
  return (
    <li>
      <a className="record-link" href={href}>
        {weekly ? "WRC" : record.symbol} · <DateText value={record.day} />
      </a>
      <small data-met={record.met ?? undefined}>
        {record.met === null ? m.unassessed : record.met ? m.met : m.missed}
      </small>
    </li>
  );
}

export function GoalCards({
  metrics,
  mistake,
  streak,
}: {
  metrics: readonly ProgressMetric[];
  mistake?: string;
  streak: number;
}) {
  const { format } = useLocale();
  const m = useProgressMessages();
  return (
    <div className="progress-goals">
      {metrics.map((metric) => {
        const { goal, value, score, target, total, assessed, met, records } =
          metric;
        const isMistake = goal === GOAL.MISTAKE;
        const weekly = goal === GOAL.REVIEW;
        const label = m.goalNames[goal];
        const amount =
          value === null
            ? EMPTY_VALUE
            : isMistake
              ? format.integer.format(value)
              : weekly
                ? met + " / " + total
                : format.percentage.format(value / 100);
        const threshold = isMistake
          ? format.integer.format(target)
          : format.percentage.format(target / 100);
        return (
          <article
            className="panel progress-goal"
            key={goal}
            data-achieved={score === 1 || undefined}
          >
            <div className="progress-goal-heading">
              <h3>{label}</h3>
              <InfoTip label={label} text={m.goalHelp[goal]} />
            </div>
            {isMistake && <small>{mistake || m.setMistake}</small>}
            <div className="progress-goal-numbers">
              <strong>{amount}</strong>
              <small>
                {m.target} {threshold}
              </small>
            </div>
            <progress
              className="progress-meter"
              aria-label={m.attainment + " · " + label}
              value={score ?? 0}
              max={1}
              aria-valuetext={
                score === null ? m.noData : format.percentage.format(score)
              }
            />
            {assessed > 0 && !isMistake && !weekly && (
              <small>{m.metCount(met, assessed)}</small>
            )}
            {total > 0 && (isMistake || assessed < total) && (
              <small>{m.assessed(assessed, total)}</small>
            )}
            {isMistake && assessed > 0 && (
              <small>
                {m.streak} · {streak}
              </small>
            )}
            {records.length > 0 && (
              <details className="progress-evidence">
                <summary>{m.records}</summary>
                <ul>
                  {records.map((record) => (
                    <RecordLink
                      key={record.id}
                      record={record}
                      weekly={weekly}
                    />
                  ))}
                </ul>
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}
