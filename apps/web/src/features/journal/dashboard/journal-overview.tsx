import { isOpenPlan } from "@liquidation/domain/plans/plan-lifecycle";
import {
  defaultPreparationPeriod,
  localDay,
  periodBounds,
  shiftDay,
} from "@liquidation/domain/workspace/period";
import type { PreparationPeriod } from "@liquidation/domain/workspace/types";
import { useId, useState } from "react";
import { PAGE_HASHES } from "../../../app/constants.ts";
import { planHref } from "../../../app/page.ts";
import { formatCompactDay } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { DateText } from "../../../shared/ui/date-text.tsx";
import { InstrumentIcons } from "../../../shared/ui/instrument-picker.tsx";
import { Panel } from "../../../shared/ui/layout.tsx";
import { CalendarPanel } from "../../market/calendar-panel.tsx";
import { PlanStatusChip } from "../../plans/details/plan-facts.tsx";
import { prioritizePlansInProgress } from "../../plans/list/filters.ts";
import { usePlanMessages } from "../../plans/messages.ts";
import { useWorkspaceMessages } from "../../workspace/messages.ts";
import { PeriodThoughtsPanel } from "../../workspace/planning/period-thoughts-panel.tsx";
import { WeeklyWatchlistPanel } from "../../workspace/planning/weekly-watchlist-panel.tsx";
import { useJournal } from "../data/store.ts";
import { ReviewPanel } from "./review-panel.tsx";

export function JournalOverview({ today }: { today: string }) {
  const [choice, setChoice] = useState<{
    day: string;
    period: PreparationPeriod;
  }>();
  const period =
    choice?.day === today ? choice.period : defaultPreparationPeriod(today);
  const { t } = useLocale();
  const m = useWorkspaceMessages();
  const p = usePlanMessages();
  const updateId = useId();
  const { start } = periodBounds(period, today);
  const yesterday = shiftDay(today, -1);
  const plans = useJournal((state) => state.plans);
  const active = prioritizePlansInProgress(plans.filter(isOpenPlan));
  return (
    <div className="dashboard-split">
      <div className="layout">
        <PeriodThoughtsPanel
          key={period + ":" + start}
          day={today}
          period={period}
          onPeriodChange={(next) => setChoice({ day: today, period: next })}
        />
        <ReviewPanel key={today} today={today} />
        <CalendarPanel />
      </div>
      <div className="layout">
        <WeeklyWatchlistPanel today={today} />
        <Panel title={m.activePlans} detail={active.length}>
          {active.length ? (
            <ul className="dashboard-plan-list">
              {active.slice(0, 8).map((plan) => {
                const updatedDay = localDay(plan.updatedAt);
                const updatedToday = updatedDay === today;
                const label = updatedToday
                  ? p.updatedToday
                  : updatedDay === yesterday
                    ? p.updatedYesterday
                    : p.updated + " " + formatCompactDay(updatedDay);
                const badgeId = updateId + plan.id;

                return (
                  <li key={plan.id}>
                    <a
                      className="dashboard-plan-link"
                      href={planHref(plan.id)}
                      aria-label={plan.setup.title}
                      aria-describedby={badgeId}
                    >
                      <div className="dashboard-plan-heading">
                        <div className="dashboard-plan-identity">
                          <span className="record-link">
                            {plan.setup.title}
                          </span>
                          <div className="dashboard-plan-meta">
                            <span className="instrument-label">
                              <InstrumentIcons symbol={plan.setup.symbol} />
                              {plan.setup.symbol}
                            </span>
                            <span
                              className="dashboard-plan-updated"
                              data-today={updatedToday || undefined}
                              id={badgeId}
                            >
                              <DateText value={plan.updatedAt} label={label} />
                            </span>
                          </div>
                        </div>
                        <PlanStatusChip plan={plan} compact />
                      </div>
                      {plan.setup.entryCondition && (
                        <p className="record-prose">
                          {plan.setup.entryCondition}
                        </p>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>{m.noActivePlans}</p>
          )}
          <a className="record-link" href={PAGE_HASHES.plans}>
            {t.plansNav} →
          </a>
        </Panel>
      </div>
    </div>
  );
}
