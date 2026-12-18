import { TRASH_KIND } from "../journal/trash/constants.ts";
import { trashedRecords } from "../journal/trash/trash.ts";
import { mistakeKeys } from "../trades/mistakes.ts";
import { tradeTagKey } from "../trades/trade-tags.ts";
import type { Trade } from "../trades/types.ts";
import { PERIOD, WEEK_LENGTH } from "../workspace/constants.ts";
import { localDay, periodBounds, shiftDay } from "../workspace/period.ts";
import type { Preparation, Report, ReviewBreaks } from "../workspace/types.ts";
import { defaultProgressGoals } from "./config.ts";
import {
  GOAL,
  GOALS,
  MARKET_CONDITION,
  PROGRESS_PERIOD,
  QUALITY_SETUP_RATING,
  RISK_ADHERENCE,
} from "./constants.ts";
import type {
  ProgressEntry,
  ProgressGoal,
  ProgressMetric,
  ProgressMilestone,
  ProgressPeriod,
  ProgressRecord,
  ProgressSource,
} from "./types.ts";

export function progressBounds(period: ProgressPeriod, day: string) {
  if (period === PROGRESS_PERIOD.MONTH) return periodBounds(PERIOD.MONTH, day);
  const year = day.slice(0, 4);
  return { start: year + "-01-01", through: year + "-12-31" };
}

export function completedMilestone(milestone: ProgressMilestone) {
  return Boolean(
    (milestone.evidence || milestone.href) &&
    milestone.tasks.every(({ done }) => done),
  );
}

export function routineDays(
  preparations: readonly Preparation[],
  start: string,
  through: string,
  breaks?: ReviewBreaks,
) {
  return preparations
    .filter(
      ({ kind, start: day }) =>
        kind === PERIOD.DAY &&
        day >= start &&
        day <= through &&
        !breaks?.[PERIOD.DAY][day] &&
        !breaks?.[PERIOD.WEEK][periodBounds(PERIOD.WEEK, day).start],
    )
    .flatMap(({ start: day, tasks }) => {
      const routine = tasks.filter((task) => task.routine);
      return routine.length
        ? [{ day, done: routine.every((task) => task.done) }]
        : [];
    })
    .sort((a, b) => b.day.localeCompare(a.day));
}

function riskRules(entry: ProgressEntry, limit?: number) {
  const percent = entry.riskSizing?.percent;
  if (
    entry.riskAdherence === RISK_ADHERENCE.BREACHED ||
    (limit !== undefined && percent !== undefined && percent > limit)
  )
    return false;
  return entry.riskAdherence === RISK_ADHERENCE.FOLLOWED ? true : null;
}

function record(entry: ProgressEntry, met: boolean | null): ProgressRecord {
  return {
    id: entry.id,
    day: localDay(entry.openedAt),
    symbol: entry.symbol,
    open: !("closedAt" in entry),
    met,
  };
}

function reviews(
  reports: readonly Report[],
  start: string,
  through: string,
  today: string,
  breaks?: ReviewBreaks,
): ProgressRecord[] {
  const byWeek = new Map(
    reports
      .filter(({ kind }) => kind === PERIOD.WEEK)
      .map((report) => [report.start, report]),
  );
  const rows: ProgressRecord[] = [];
  for (
    let monday = periodBounds(PERIOD.WEEK, start).start;
    ;
    monday = shiftDay(monday, WEEK_LENGTH)
  ) {
    const sunday = shiftDay(monday, WEEK_LENGTH - 1);
    if (sunday > through || sunday >= today) break;
    if (breaks?.[PERIOD.WEEK][monday]) continue;
    const report = byWeek.get(monday);
    rows.unshift({
      id: monday,
      day: sunday,
      symbol: "",
      open: false,
      met: Boolean(report && (report.overview || report.next || report.lesson)),
    });
  }
  return rows;
}

function metric(
  goal: ProgressGoal,
  target: number,
  records: ProgressRecord[],
  streak?: number,
): ProgressMetric {
  const met = records.filter((record) => record.met === true).length;
  const assessed = records.filter((record) => record.met !== null).length;
  const value = assessed ? (streak ?? (met / assessed) * 100) : null;
  return {
    goal,
    target,
    met,
    assessed,
    total: records.length,
    records,
    value,
    score: value === null ? null : Math.min(1, value / target),
  };
}

function mistakeRecords(trades: readonly Trade[], mistake?: string) {
  const key = tradeTagKey(mistake ?? "");
  return trades.map((trade) => {
    const violation = key && mistakeKeys(trade).includes(key);
    return record(
      trade,
      violation ? false : key && trade.mistakesReviewed ? true : null,
    );
  });
}

export function mistakeTrend(trades: readonly Trade[], mistake: string) {
  const months = Map.groupBy(mistakeRecords(trades, mistake), ({ day }) =>
    day.slice(0, 7),
  );
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, records]) => ({
      month,
      reviewed: records.filter(({ met }) => met !== null).length,
      violations: records.filter(({ met }) => met === false).length,
    }));
}

export function measureProgress(
  source: ProgressSource,
  start: string,
  through: string,
  today: string,
) {
  const end = through < today ? through : today;
  const inRange = ({ openedAt }: ProgressEntry) => {
    const day = localDay(openedAt);
    return day >= start && day <= end;
  };
  const trades = source.trades.filter(inRange);
  const entries = [...trades, ...source.positions.filter(inRange)].sort(
    (a, b) =>
      Date.parse(b.openedAt) - Date.parse(a.openedAt) ||
      a.id.localeCompare(b.id),
  );
  const plans = new Map(
    [...trashedRecords(source.trash, TRASH_KIND.PLAN), ...source.plans].map(
      (plan) => [plan.id, plan],
    ),
  );
  const {
    goals = defaultProgressGoals(),
    mistake,
    riskLimit,
  } = source.workspace.progress ?? {};
  const risk = entries.map((entry) =>
    record(entry, riskRules(entry, riskLimit)),
  );
  const mistakes = mistakeRecords(
    trades.toSorted(
      (a, b) =>
        Date.parse(a.openedAt) - Date.parse(b.openedAt) ||
        a.id.localeCompare(b.id),
    ),
    mistake,
  );
  let streak = 0;
  let longest = 0;
  for (const { met } of mistakes) {
    streak = met === true ? streak + 1 : 0;
    longest = Math.max(longest, streak);
  }
  const rows = {
    [GOAL.MARKET]: entries.map((entry) =>
      record(
        entry,
        entry.marketCondition
          ? entry.marketCondition === MARKET_CONDITION.GREEN
          : null,
      ),
    ),
    [GOAL.SETUP]: trades.map((trade) =>
      record(
        trade,
        trade.setupRating === undefined
          ? null
          : trade.setupRating >= QUALITY_SETUP_RATING,
      ),
    ),
    [GOAL.RISK]: risk,
    [GOAL.REVIEW]: reviews(
      source.workspace.reports,
      start,
      end,
      today,
      source.workspace.reviewBreaks,
    ),
    [GOAL.MISTAKE]: mistakes.reverse(),
    [GOAL.PLAN]: entries.map((entry) => {
      const plan = entry.planId ? plans.get(entry.planId) : undefined;
      return record(
        entry,
        Boolean(
          plan &&
          plan.setup.symbol === entry.symbol &&
          Date.parse(plan.createdAt) <= Date.parse(entry.openedAt),
        ),
      );
    }),
    [GOAL.COVERAGE]: trades.map((trade) =>
      record(
        trade,
        Boolean(
          trade.setupRating !== undefined &&
          trade.mistakesReviewed &&
          riskRules(trade, riskLimit) !== null,
        ),
      ),
    ),
  };
  const metrics = GOALS.filter((goal) => goals[goal].enabled).map((goal) =>
    metric(
      goal,
      goals[goal].target,
      rows[goal],
      goal === GOAL.MISTAKE ? longest : undefined,
    ),
  );
  const scores = metrics.flatMap(({ score }) =>
    score === null ? [] : [score],
  );
  return {
    metrics,
    score: scores.length
      ? scores.reduce((sum, value) => sum + value, 0) / scores.length
      : null,
    preliminary:
      metrics.length > scores.length ||
      metrics.some(({ assessed, total }) => assessed < total),
    assessedGoals: scores.length,
    closed: trades.length,
    reviewed: rows[GOAL.COVERAGE].filter(({ met }) => met === true).length,
    riskViolations: risk.filter(({ met }) => met === false).length,
    streak,
  };
}
