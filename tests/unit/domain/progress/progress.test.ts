import { journalSchema } from "@liquidation/domain/journal/journal";
import {
  completedMilestone,
  measureProgress,
  mistakeTrend,
  progressBounds,
  routineDays,
} from "@liquidation/domain/progress/analytics";
import { defaultProgressGoals } from "@liquidation/domain/progress/config";
import {
  GOAL,
  PROGRESS_PERIOD,
  PROGRESS_STAGES,
} from "@liquidation/domain/progress/constants";
import { conditionAtEntry } from "@liquidation/domain/progress/entry";
import { SESSION_NOTE_FIELDS } from "@liquidation/domain/workspace/session-analysis";
import { expect, test } from "vitest";

const year = "2026-12";
const id = () => crypto.randomUUID();
const at = (day: string, hour = "14") =>
  year + "-" + day + "T" + hour + ":00:00Z";
const trade = (day: string) => ({
  id: id(),
  symbol: "EURUSD",
  direction: "long",
  openedAt: at(day),
  closedAt: at(day, "15"),
  profit: -25,
  commission: 0,
  swap: 0,
  risk: null,
  notes: "",
});
const plan = (day: string) => ({
  id: id(),
  revision: 1,
  createdAt: at(day, "10"),
  updatedAt: at(day, "10"),
  setup: {
    symbol: "EURUSD",
    direction: "long",
    title: "Test plan",
    entryCondition: "Retest",
  },
  review: { status: "waiting" },
});
const milestone = {
  focus: "Baseline",
  outcome: "Baseline report",
  tasks: [{ text: "Check entries", done: true }],
  evidence: "",
};

test("scores entry cohorts without treating missing assessments as failures", () => {
  const before = plan("01");
  const after = plan("03");
  const journal = journalSchema.parse({
    version: 1,
    plans: [before, after],
    trades: [
      {
        ...trade("01"),
        marketCondition: "green",
        setupRating: 5,
        riskAdherence: "followed",
        mistakesReviewed: true,
        planId: before.id,
      },
      {
        ...trade("02"),
        marketCondition: "yellow",
        setupRating: 3,
        riskAdherence: "followed",
        riskSizing: { accountId: id(), percent: 2, balanceCents: 10_000 },
        risk: 2,
        mistakes: ["Chasing"],
        mistakesReviewed: true,
        planId: after.id,
      },
      trade("03"),
      {
        ...trade("04"),
        marketCondition: "green",
        setupRating: 4,
        riskAdherence: "followed",
        mistakesReviewed: true,
        closedAt: "2027-01-04T15:00:00Z",
      },
    ],
    workspace: {
      progress: {
        revision: 1,
        start: "2026-12-01",
        goals: defaultProgressGoals(),
        milestones: Array.from({ length: PROGRESS_STAGES }, () => milestone),
        riskLimit: 1,
        mistake: "chasing",
        routine: { plan: "", examples: "", journal: "", practice: "" },
      },
      reports: [
        {
          kind: "week",
          start: "2026-11-30",
          revision: 1,
          grade: "",
          quality: "",
          focus: "",
          process: "",
          learned: "",
          errors: "",
          best: "",
          overview: "Completed",
          missed: "",
          lesson: "",
          next: "",
          assessments: [],
        },
      ],
    },
  });
  const bounds = progressBounds(PROGRESS_PERIOD.YEAR, "2026-12-01");
  const result = measureProgress(
    journal,
    bounds.start,
    bounds.through,
    "2026-12-13",
  );
  const metrics = Object.fromEntries(
    result.metrics.map((metric) => [metric.goal, metric]),
  );
  expect(result).toMatchObject({
    preliminary: true,
    riskViolations: 1,
    closed: 4,
    reviewed: 3,
    streak: 1,
    assessedGoals: 7,
  });
  expect(metrics[GOAL.MARKET]).toMatchObject({
    total: 4,
    assessed: 3,
    met: 2,
    target: 85,
  });
  expect(metrics[GOAL.SETUP]).toMatchObject({ total: 4, assessed: 3, met: 2 });
  expect(metrics[GOAL.PLAN]).toMatchObject({ total: 4, assessed: 4, met: 1 });
  expect(metrics[GOAL.RISK]).toMatchObject({ total: 4, assessed: 3, met: 2 });
  expect(metrics[GOAL.MISTAKE]).toMatchObject({
    total: 4,
    assessed: 3,
    value: 1,
  });
  expect(metrics[GOAL.COVERAGE]).toMatchObject({
    total: 4,
    assessed: 4,
    met: 3,
  });
  const december = measureProgress(
    journal,
    "2026-12-01",
    "2026-12-31",
    "2026-12-13",
  );
  expect(
    december.metrics.find(({ goal }) => goal === GOAL.REVIEW),
  ).toMatchObject({ total: 1, met: 1 });
  expect(mistakeTrend(journal.trades, "chasing")).toEqual([
    { month: year, reviewed: 3, violations: 1 },
  ]);
});

test("uses the last matching session classification actually saved before entry", () => {
  const session = {
    id: id(),
    revision: 1,
    day: "2026-12-08",
    symbol: "EURUSD",
    title: "",
    routine: [],
    rates: { basis: "policy", horizon: "" },
    notes: Object.fromEntries(SESSION_NOTE_FIELDS.map((field) => [field, ""])),
    marketCondition: "green",
    marketConditionAt: at("08", "10"),
  };
  const journal = journalSchema.parse({
    version: 1,
    trades: [],
    workspace: {
      sessionAnalyses: [
        session,
        {
          ...session,
          id: id(),
          marketCondition: "yellow",
          marketConditionAt: at("08", "11"),
        },
        {
          ...session,
          id: id(),
          marketCondition: "red",
          marketConditionAt: at("08", "17"),
        },
        {
          ...session,
          id: id(),
          symbol: "GBPUSD",
          marketCondition: "red",
          marketConditionAt: at("08", "12"),
        },
      ],
    },
  });
  expect(
    conditionAtEntry(journal.workspace.sessionAnalyses, "EURUSD", at("08"))
      ?.marketCondition,
  ).toBe("yellow");
  expect(
    conditionAtEntry(
      journal.workspace.sessionAnalyses,
      "EURUSD",
      at("08", "09"),
    ),
  ).toBeUndefined();
});

test("requires both milestone tasks and evidence and counts tagged practice days", () => {
  expect(completedMilestone(milestone)).toBe(false);
  expect(completedMilestone({ ...milestone, href: "#reports" })).toBe(true);
  expect(
    completedMilestone({
      ...milestone,
      evidence: "Done",
      tasks: [{ text: "Check", done: false }],
    }),
  ).toBe(false);
  const journal = journalSchema.parse({
    version: 1,
    trades: [],
    workspace: {
      preparations: [
        {
          kind: "day",
          start: "2026-12-01",
          revision: 1,
          outlook: "",
          news: "",
          watch: "",
          tasks: [
            { id: id(), text: "Plan", done: true, routine: "plan" },
            { id: id(), text: "Unrelated", done: false },
          ],
        },
        {
          kind: "day",
          start: "2026-12-02",
          revision: 1,
          outlook: "",
          news: "",
          watch: "",
          tasks: [{ id: id(), text: "Unrelated", done: true }],
        },
      ],
    },
  });
  expect(
    routineDays(journal.workspace.preparations, "2026-12-01", "2026-12-31"),
  ).toEqual([{ day: "2026-12-01", done: true }]);
});
