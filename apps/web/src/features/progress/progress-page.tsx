import { tradeStatistics } from "@liquidation/domain/analytics/trade-statistics";
import {
  measureProgress,
  mistakeTrend,
  progressBounds,
  routineDays,
} from "@liquidation/domain/progress/analytics";
import { PROGRESS_PERIOD } from "@liquidation/domain/progress/constants";
import type { ProgressPeriod } from "@liquidation/domain/progress/types";
import { tradeTagKey } from "@liquidation/domain/trades/trade-tags";
import type { Trade } from "@liquidation/domain/trades/types";
import { PERIOD } from "@liquidation/domain/workspace/constants";
import {
  calendarDate,
  localDay,
  periodBounds,
} from "@liquidation/domain/workspace/period";
import { useMemo, useState } from "react";
import { PAGE_HASHES } from "../../app/constants.ts";
import { cardsHref, reportHref, thoughtHref } from "../../app/page.ts";
import { EMPTY_VALUE, LOCALES } from "../../shared/constants.ts";
import { createCurrencyFormatter, numericTone } from "../../shared/format.ts";
import { useLocale } from "../../shared/messages.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { InfoTip } from "../../shared/ui/info-tip.tsx";
import { Panel } from "../../shared/ui/layout.tsx";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { JOURNAL_STATUS } from "../journal/data/constants.ts";
import { useJournal } from "../journal/data/store.ts";
import { JournalUnavailable } from "../journal/journal-unavailable.tsx";
import { useMarketCalendar } from "../market/calendar-context.tsx";
import { useReportIndexMessages } from "../workspace/reports/index-messages.ts";
import { useStatisticsMessages } from "../statistics/messages.ts";
import { GoalCards } from "./goal-cards.tsx";
import { useProgressMessages } from "./messages.ts";
import { ProgressSettings } from "./progress-settings.tsx";
import { Roadmap } from "./roadmap.tsx";
import { defaultProgress } from "./template.ts";
import "./progress.css";

function FinancialRows({
  trades,
  baseline,
  start,
  through,
  currency,
}: {
  trades: readonly Trade[];
  baseline: string;
  start: string;
  through: string;
  currency: string;
}) {
  const { t, format, language } = useLocale();
  const stats = useStatisticsMessages();
  const m = useProgressMessages();
  const money = createCurrencyFormatter(LOCALES[language], currency);
  const baselineRange = progressBounds(PROGRESS_PERIOD.MONTH, baseline);
  const baselineRow = {
    ...baselineRange,
    label: (
      <a className="record-link" href={reportHref(PERIOD.MONTH, baseline)}>
        {m.baselineMonth} · <DateText value={baseline} /> →
      </a>
    ),
  };
  const rows =
    start === baselineRange.start && through === baselineRange.through
      ? [baselineRow]
      : [
          {
            start,
            through,
            label: (
              <>
                <DateText value={start} /> – <DateText value={through} />
              </>
            ),
          },
          baselineRow,
        ];
  return (
    <Panel title={m.financials}>
      <div
        className="table"
        tabIndex={0}
        role="region"
        aria-label={m.financials}
      >
        <table>
          <thead>
            <tr>
              <th scope="col">{m.period}</th>
              <th scope="col">{t.pnl}</th>
              <th scope="col">{stats.expectancyR}</th>
              <th scope="col">{m.drawdown}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ start, through, label }) => {
              const closed = trades.filter((trade) => {
                const day = localDay(trade.closedAt);
                return day >= start && day <= through;
              });
              const results = tradeStatistics(closed);
              return (
                <tr key={start + ":" + through}>
                  <th scope="row">{label}</th>
                  <td className={numericTone(results.net)}>
                    {closed.length ? money.format(results.net) : EMPTY_VALUE}
                  </td>
                  <td>
                    {results.expectancyR === null
                      ? EMPTY_VALUE
                      : format.money.format(results.expectancyR) + " R"}
                  </td>
                  <td>
                    {closed.length
                      ? money.format(results.maxDrawdown)
                      : EMPTY_VALUE}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

export default function ProgressPage() {
  const { t, format, language } = useLocale();
  const m = useProgressMessages();
  const c = useReportIndexMessages();
  const { today } = useMarketCalendar();
  const { status, trades, positions, plans, trash, workspace, currency } =
    useJournal();
  const [period, setPeriod] = useState<ProgressPeriod>(PROGRESS_PERIOD.MONTH);
  const [month, setMonth] = useState<string>();
  const [year, setYear] = useState<string>();
  const [editing, setEditing] = useState(false);
  const monthValue = month ?? today.slice(0, 7);
  const yearValue = year ?? today.slice(0, 4);
  const monthly = period === PROGRESS_PERIOD.MONTH;
  const { start, through } = progressBounds(
    period,
    (monthly ? monthValue : yearValue + "-01") + "-01",
  );
  const config = workspace.progress ?? defaultProgress(today, language);
  const summary = useMemo(
    () =>
      measureProgress(
        { trades: trades ?? [], positions, plans, trash, workspace },
        start,
        through,
        today,
      ),
    [trades, positions, plans, trash, workspace, start, through, today],
  );
  const routine = routineDays(
    workspace.preparations,
    start,
    through < today ? through : today,
    workspace.reviewBreaks,
  );
  const breaks = workspace.reviewBreaks;
  const dailyBreaks = Object.keys(breaks?.[PERIOD.DAY] ?? {}).filter(
    (day) => day >= start && day <= through && day <= today,
  ).length;
  const weeklyBreaks = Object.keys(breaks?.[PERIOD.WEEK] ?? {}).filter(
    (day) =>
      day <= through &&
      day <= today &&
      periodBounds(PERIOD.WEEK, day).through >= start,
  ).length;
  const years = new Set([
    yearValue,
    today.slice(0, 4),
    config.start.slice(0, 4),
    monthValue.slice(0, 4),
  ]);
  for (const entry of [...(trades ?? []), ...positions])
    years.add(localDay(entry.openedAt).slice(0, 4));
  for (const report of workspace.reports) years.add(report.start.slice(0, 4));
  for (const { start } of workspace.preparations) years.add(start.slice(0, 4));
  const mistakes = [
    ...new Map(
      (trades ?? []).flatMap(({ mistakes }) =>
        (mistakes ?? []).map((mistake) => [tradeTagKey(mistake), mistake]),
      ),
    ).values(),
  ].sort((a, b) => a.localeCompare(b));
  const trend =
    config.mistake &&
    mistakeTrend(
      (trades ?? []).filter(
        ({ openedAt }) => localDay(openedAt).slice(0, 4) === start.slice(0, 4),
      ),
      config.mistake,
    );
  const monthFormat = new Intl.DateTimeFormat(LOCALES[language], {
    month: "short",
    timeZone: "UTC",
  });

  if (status !== JOURNAL_STATUS.READY)
    return (
      <JournalUnavailable
        backHref={PAGE_HASHES.journal}
        backLabel={t.backJournal}
        missing={t.unavailable}
      />
    );

  return (
    <main className="workspace-page progress-page">
      <header className="page-heading">
        <h1>{t.progressNav}</h1>
        <button
          className="secondary"
          type="button"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          {m.configure}
        </button>
      </header>
      <div className="layout">
        {editing && (
          <ProgressSettings
            config={config}
            revision={workspace.progress?.revision}
            mistakes={mistakes}
            onClose={() => setEditing(false)}
          />
        )}
        <div className="progress-period" role="group" aria-label={m.period}>
          {Object.values(PROGRESS_PERIOD).map((key) => (
            <button
              key={key}
              className="secondary"
              type="button"
              aria-pressed={period === key}
              onClick={() => {
                if (period === key) return;
                if (key === PROGRESS_PERIOD.YEAR)
                  setYear(monthValue.slice(0, 4));
                else if (yearValue !== monthValue.slice(0, 4))
                  setMonth(yearValue + monthValue.slice(4));
                setPeriod(key);
              }}
            >
              {m[key]}
            </button>
          ))}
          {monthly ? (
            <label>
              <span className="visually-hidden">{m.selectedMonth}</span>
              <input
                type="month"
                value={monthValue}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  if (/^\d{4}-(?:0[1-9]|1[0-2])$/u.test(value)) setMonth(value);
                }}
              />
            </label>
          ) : (
            <SelectField
              label={m.selectedYear}
              value={yearValue}
              onChange={(event) => setYear(event.currentTarget.value)}
            >
              {[...years]
                .sort()
                .reverse()
                .map((item) => (
                  <option key={item}>{item}</option>
                ))}
            </SelectField>
          )}
        </div>
        <Panel
          title={m.achievement}
          detail={<InfoTip label={m.achievement} text={m.summaryHelp} />}
        >
          <div className="progress-overview">
            <div className="progress-overview-score">
              <strong>
                {summary.score === null
                  ? EMPTY_VALUE
                  : format.percentage.format(summary.score)}
              </strong>
              {summary.preliminary && summary.score !== null && (
                <span>{m.preliminary}</span>
              )}
            </div>
            <progress
              className="progress-meter"
              aria-label={m.achievement}
              value={summary.score ?? 0}
              max={1}
              aria-valuetext={
                summary.score === null
                  ? m.noData
                  : format.percentage.format(summary.score)
              }
            />
            <div className="progress-overview-detail">
              <span>
                {summary.score === null
                  ? m.noData
                  : m.dataCoverage(
                      summary.assessedGoals,
                      summary.metrics.length,
                    )}
              </span>
              {(dailyBreaks > 0 || weeklyBreaks > 0) && (
                <a className="record-link" href={cardsHref(start)}>
                  {c.skipped} · DRC {dailyBreaks} · WRC {weeklyBreaks}
                </a>
              )}
              {summary.closed > 0 && (
                <span>{m.tradeCoverage(summary.reviewed, summary.closed)}</span>
              )}
              {summary.riskViolations > 0 && (
                <strong className="negative">
                  {m.riskViolations(summary.riskViolations)}
                </strong>
              )}
            </div>
          </div>
        </Panel>
        <GoalCards
          metrics={summary.metrics}
          mistake={config.mistake}
          streak={summary.streak}
        />
        {trend && trend.length > 0 && (
          <Panel title={m.mistakeTrend} detail={config.mistake}>
            <ul className="progress-month-trend">
              {trend.map(({ month, violations, reviewed }) => (
                <li key={month}>
                  <span>{monthFormat.format(calendarDate(month + "-01"))}</span>
                  <strong>
                    {reviewed ? violations + " / " + reviewed : EMPTY_VALUE}
                  </strong>
                  <progress
                    className="progress-meter"
                    aria-label={month}
                    value={reviewed ? violations / reviewed : 0}
                    max={1}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        <Roadmap
          config={config}
          revision={workspace.progress?.revision}
          today={today}
          month={monthly ? monthValue : undefined}
        />
        <Panel
          title={m.dailyRoutine}
          detail={
            <a className="record-link" href={thoughtHref(today)}>
              {m.routineWhere} →
            </a>
          }
        >
          <p>
            {m.routineCount(
              routine.filter(({ done }) => done).length,
              routine.length,
            )}
          </p>
          {routine.length > 0 && (
            <ul className="workspace-history">
              {routine.map(({ day, done }) => (
                <li key={day} className={done ? "positive" : undefined}>
                  <a className="record-link" href={thoughtHref(day)}>
                    <DateText value={day} />
                  </a>
                  <small>{done ? m.completedFocus : m.unassessed}</small>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <FinancialRows
          start={start}
          through={through}
          trades={trades ?? []}
          baseline={config.start}
          currency={currency}
        />
      </div>
    </main>
  );
}
