import { ICON_ACTION } from "../../../shared/ui/constants.ts";
import { IconAction } from "../../../shared/ui/icon-action.tsx";
import { TRASH_KIND } from "@liquidation/domain/journal/trash/constants";
import { DeleteRecord } from "../../trash/delete-record.tsx";
import { PAGE_VIEW } from "../../../app/constants.ts";
import type { PlanRowProps, PlansTableProps } from "./types.ts";

import { planHref } from "../../../app/page.ts";
import { EMPTY_VALUE } from "../../../shared/constants.ts";
import { numericTone } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { TradeSideBadge } from "../../../shared/ui/direction-badge.tsx";
import { InstrumentIcons } from "../../../shared/ui/instrument-picker.tsx";
import { RecordRow } from "../../../shared/ui/record-row.tsx";
import { useMarketCalendar } from "../../market/calendar-context.tsx";
import { usePlaybookMessages } from "../../playbooks/messages.ts";
import {
  PlanNarrativeLabel,
  PlanOutcomeValue,
  PlanSpan,
  PlanStatusChip,
} from "../details/plan-facts.tsx";
import { PlanPlaybookLink } from "../editor/plan-playbook.tsx";
import { usePlanMessages } from "../messages.ts";
import { PlanUpdatedBadge } from "../plan-updated-badge.tsx";

function PlanRow({ plan, actual, today }: PlanRowProps) {
  const p = usePlanMessages();
  const { format } = useLocale();
  const { id, setup, review } = plan;
  const href = planHref(id);
  const count = (number: number) => format.integer.format(number);
  const totalR = actual?.totalR ?? null;
  return (
    <RecordRow className="plan-row" openRecord={href}>
      <th scope="row" className="plan-name">
        <a href={href}>{setup.title}</a>
        <small className="plan-row-market">
          <span className="instrument-label">
            <InstrumentIcons symbol={setup.symbol} />
            {setup.symbol}
          </span>
        </small>
      </th>
      <td>
        <PlanNarrativeLabel setup={setup} />
      </td>
      <td>
        <TradeSideBadge side={setup.direction} />
      </td>
      <td>
        <PlanSpan setup={setup} compact />
      </td>
      <td>
        <PlanUpdatedBadge value={plan.updatedAt} today={today} />
      </td>
      <td>
        <a
          className="plan-status-link"
          href={planHref(id, PAGE_VIEW.REVIEW)}
          aria-label={`${p.changeStatus} · ${setup.title} · ${p[plan.review.status]}`}
        >
          <PlanStatusChip plan={plan} compact />
        </a>
      </td>
      <td className="plan-table-playbook">
        <PlanPlaybookLink reference={setup.playbook} />
      </td>
      <td>
        {actual?.count ? (
          <div className="plan-table-counts">
            {actual.closed > 0 && (
              <span>
                {p.closedState} · {count(actual.closed)}
              </span>
            )}
            {actual.open > 0 && (
              <span>
                {p.openState} · {count(actual.open)}
              </span>
            )}
          </div>
        ) : (
          EMPTY_VALUE
        )}
      </td>
      <td>
        <PlanOutcomeValue review={review} />
      </td>
      <td
        className="plan-table-result"
        title={
          actual?.missingRisk
            ? p.missingRisk + " · " + count(actual.missingRisk)
            : undefined
        }
      >
        {totalR === null ? (
          EMPTY_VALUE
        ) : (
          <strong className={numericTone(totalR)}>
            {format.money.format(totalR)} R
          </strong>
        )}
      </td>
      <td className="plan-table-actions">
        <div className="plan-row-actions">
          <IconAction
            icon={ICON_ACTION.EDIT}
            label={`${p.edit} · ${setup.title}`}
            href={planHref(id, PAGE_VIEW.EDIT)}
          />
          <DeleteRecord
            kind={TRASH_KIND.PLAN}
            recordKey={id}
            revision={plan.revision}
            recordLabel={setup.title}
          />
        </div>
      </td>
    </RecordRow>
  );
}

export function PlansTable({ groups, execution, label }: PlansTableProps) {
  const { format, t } = useLocale();
  const { today } = useMarketCalendar();
  const p = usePlanMessages();
  const b = usePlaybookMessages();

  return (
    <div
      className="table plans-table"
      role="region"
      aria-label={label ?? p.allPlans}
      tabIndex={0}
    >
      <table aria-label={label ?? p.allPlans}>
        <thead>
          <tr>
            <th scope="col">{p.title}</th>
            <th scope="col">{p.narrativeColumn}</th>
            <th scope="col">{t.side}</th>
            <th scope="col">{p.period}</th>
            <th scope="col">{p.updated}</th>
            <th scope="col">{p.status}</th>
            <th scope="col">{b.link}</th>
            <th scope="col">{p.linked}</th>
            <th scope="col">{p.planOutcome}</th>
            <th scope="col">{p.result}</th>
            <th scope="col" className="plan-table-actions">
              {p.actions}
            </th>
          </tr>
        </thead>
        {groups.map(({ period, plans }) => (
          <tbody key={period}>
            <tr className="plan-table-group" data-period={period}>
              <th scope="rowgroup" colSpan={11}>
                <div className="plan-group-heading">
                  <span>{p[period]}</span>
                  <span className="plan-group-count">
                    {format.integer.format(plans.length)}
                  </span>
                </div>
              </th>
            </tr>
            {plans.map((plan) => (
              <PlanRow
                key={plan.id}
                plan={plan}
                actual={execution.get(plan.id)?.actual}
                today={today}
              />
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
