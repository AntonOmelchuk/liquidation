import {
  measureProgress,
  routineDays,
} from "@liquidation/domain/progress/analytics";
import { GOAL } from "@liquidation/domain/progress/constants";
import { comparePlanPerformance } from "@liquidation/domain/analytics/plan-performance";
import { summarizeBreakevenReviews } from "@liquidation/domain/analytics/breakeven-review";
import {
  HTTP_STATUS,
  JOURNAL_ROUTES,
} from "@liquidation/domain/journal/constants";
import { journalSchema } from "@liquidation/domain/journal/journal";
import { TRASH_KIND } from "@liquidation/domain/journal/trash/constants";
import { PLAYBOOK_TEMPLATE } from "@liquidation/domain/playbooks/constants";
import { playbookCommand } from "@liquidation/domain/playbooks/playbook";
import { emptyPlaybookStrategy } from "@liquidation/domain/playbooks/strategy";
import {
  ENTRY_TYPE,
  TRADE_SESSION,
} from "@liquidation/domain/trades/constants";
import {
  RATE_BASIS,
  SESSION_NOTE_FIELDS,
  sessionSpreadBps,
} from "@liquidation/domain/workspace/session-analysis";
import { workspaceCommand } from "@liquidation/domain/workspace/workspace";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { journalHandler } from "../../../apps/local-server/src/http/journal-handler.ts";
import { createJournal } from "../../../apps/local-server/src/journal.ts";

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/1kAAAAASUVORK5CYII=",
  "base64",
);
const openedAt = "2026-11-24T08:00:00Z";
const closedAt = "2026-11-24T09:00:00Z";
const tradeDetails = {
  symbol: "EURUSD",
  direction: "long" as const,
  openedAt,
  risk: 25,
  notes: "",
};

async function withJournal(
  run: (
    journal: ReturnType<typeof createJournal>,
    baseUrl: string,
  ) => Promise<void>,
) {
  const directory = await mkdtemp(join(tmpdir(), "liquidation-planning-"));
  const journal = createJournal(directory);
  const server = createServer(journalHandler(journal));
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    await run(
      journal,
      "http://127.0.0.1:" + (server.address() as AddressInfo).port,
    );
  } finally {
    if (server.listening)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  }
}

async function post(url: string, data: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return { status: response.status, body: await response.json() };
}

test("saves two comparable rate observations and restores the analysis from trash", async () => {
  await withJournal(async (journal, baseUrl) => {
    const id = crypto.randomUUID();
    const day = "2026-12-09";
    const before = {
      base: 2.5,
      quote: 4,
      observedAt: day + "T18:00:00Z",
      source: "Recorded rates",
    };
    const after = {
      ...before,
      base: 2.65,
      quote: 3.9,
      observedAt: day + "T19:15:00Z",
    };
    const command = {
      record: "session-analysis",
      id,
      input: {
        day,
        symbol: "EURUSD",
        title: "FOMC",
        routine: ["research", "calendar"],
        rates: {
          basis: RATE_BASIS.MEETING,
          horizon: "December meeting",
          before,
        },
        notes: Object.fromEntries(
          SESSION_NOTE_FIELDS.map((field) => [field, ""]),
        ),
      },
    };
    const workspaceUrl = baseUrl + JOURNAL_ROUTES.workspace;
    expect((await post(workspaceUrl, command)).status).toBe(200);
    const next = {
      ...command,
      revision: 1,
      input: {
        ...command.input,
        rates: { ...command.input.rates, after },
      },
    };
    const invalid = {
      ...next,
      input: { ...next.input, rates: { ...next.input.rates, horizon: "" } },
    };
    expect((await post(workspaceUrl, invalid)).status).toBe(422);
    expect((await post(workspaceUrl, next)).status).toBe(200);
    expect((await post(workspaceUrl, next)).status).toBe(409);
    const [stored] = (await journal.read()).workspace.sessionAnalyses;
    expect(stored.rates).toEqual(next.input.rates);
    expect(sessionSpreadBps(stored.rates.before)).toBe(-150);
    expect(sessionSpreadBps(stored.rates.after)).toBe(-125);
    expect(sessionSpreadBps({ base: 0, quote: -0.25 })).toBe(25);
    expect(sessionSpreadBps()).toBeUndefined();
    await journal.updateTrash({
      action: "move",
      kind: TRASH_KIND.SESSION_ANALYSIS,
      key: id,
      revision: stored.revision,
    });
    const { trash, workspace } = await journal.read();
    expect(workspace.sessionAnalyses).toEqual([]);
    await journal.updateTrash({ action: "restore", id: trash[0].id });
    expect((await journal.read()).workspace.sessionAnalyses).toEqual([
      { ...stored, revision: 3 },
    ]);
  });
});

test("trash preserves linked plans and versioned playbooks through a real position close and restores records and evidence", async () => {
  await withJournal(async (journal, baseUrl) => {
    const bookId = crypto.randomUUID();
    const setupId = crypto.randomUUID();
    const ruleId = crypto.randomUUID();
    const strategy = emptyPlaybookStrategy(PLAYBOOK_TEMPLATE.COMMUNITY);
    const image = crypto.randomUUID();
    strategy.community!.chartExamples.push({
      id: crypto.randomUUID(),
      label: "Review example",
      detail: "",
      screenshotIds: [image],
    });
    const book = playbookCommand.parse({
      action: "create",
      id: bookId,
      metadata: {
        title: "Community study",
        status: "active",
        overview: "",
        notes: "",
        limits: {},
      },
      rules: {
        setups: [
          {
            id: setupId,
            name: "Model A",
            description: "",
            rules: [{ id: ruleId, label: "Ready", detail: "" }],
          },
        ],
        filters: [],
        management: [],
        strategy,
      },
    });
    await journal.updatePlaybook(book, new Map([[image, png]]));
    const planId = crypto.randomUUID();
    await journal.updatePlan({
      action: "create",
      id: planId,
      setup: {
        title: "Plan A",
        symbol: "EURUSD",
        direction: "long",
        entryCondition: "Study",
        playbook: { id: bookId },
      },
    });
    const playbook = {
      id: bookId,
      setupId,
      entry: [{ ruleId, met: true }],
    };
    await journal.updatePosition({
      action: "open",
      input: { ...tradeDetails, planId, playbook },
    });
    const position = (await journal.read()).positions[0];
    const url = baseUrl + JOURNAL_ROUTES.trash;
    expect(
      (
        await post(url, {
          action: "move",
          kind: TRASH_KIND.PLAN,
          key: planId,
          revision: 5,
        })
      ).status,
    ).toBe(409);
    const movedPlan = await post(url, {
      action: "move",
      kind: TRASH_KIND.PLAN,
      key: planId,
      revision: 1,
    });
    expect(movedPlan.status).toBe(200);
    const planTrash = journalSchema
      .parse(movedPlan.body)
      .trash.find(({ kind }) => kind === TRASH_KIND.PLAN)!;
    await post(url, {
      action: "move",
      kind: TRASH_KIND.PLAYBOOK,
      key: bookId,
      revision: 1,
    });
    await expect(
      journal.updatePosition({
        action: "open",
        input: { ...tradeDetails, planId, playbook },
      }),
    ).rejects.toThrow();
    await journal.updatePosition({
      action: "close",
      id: position.id,
      revision: position.revision,
      input: {
        closedAt,
        profit: 50,
        commission: 0,
        swap: 0,
        links: { planId, playbook },
      },
    });
    let state = await journal.read();
    expect(state.trades[0]).toMatchObject({
      id: position.id,
      planId,
      playbook,
    });
    expect(state.plans).toEqual([]);
    expect(state.playbooks).toEqual([]);
    const bookTrash = state.trash.find(
      ({ kind }) => kind === TRASH_KIND.PLAYBOOK,
    )!;
    expect(
      (
        await post(url, {
          action: "move",
          kind: TRASH_KIND.TRADE,
          key: position.id,
        })
      ).status,
    ).toBe(200);
    state = await journal.read();
    expect(state.trades).toEqual([]);
    const tradeTrash = state.trash.find(
      ({ kind }) => kind === TRASH_KIND.TRADE,
    )!;
    for (const entry of [tradeTrash, planTrash, bookTrash])
      expect(
        (await post(url, { action: "restore", id: entry.id })).status,
      ).toBe(200);
    state = await journal.read();
    expect(state.trash).toEqual([]);
    expect(state.trades[0].planId).toBe(planId);
    expect(state.playbooks[0].revision).toBe(2);
    expect(
      state.playbooks[0].rules.strategy?.community?.chartExamples[0]
        .screenshotIds,
    ).toEqual([image]);
    expect(Buffer.from((await journal.readScreenshot(image))!.bytes)).toEqual(
      png,
    );
  });
});

test("persists independent thoughts, watchlist reviews and missed trades and handles date collisions in trash", async () => {
  await withJournal(async (journal, baseUrl) => {
    const workspace = baseUrl + JOURNAL_ROUTES.workspace;
    const trash = baseUrl + JOURNAL_ROUTES.trash;
    const thought = {
      record: "thought",
      day: "2026-11-24",
      input: { text: "No opening setup today.", screenshotIds: [] },
    };
    expect((await post(workspace, thought)).status).toBe(200);
    const removed = await post(trash, {
      action: "move",
      kind: TRASH_KIND.THOUGHT,
      key: thought.day,
      revision: 1,
    });
    const old = journalSchema.parse(removed.body).trash[0];
    expect(
      (
        await post(workspace, {
          ...thought,
          input: { ...thought.input, text: "New thought" },
        })
      ).status,
    ).toBe(200);
    expect((await post(workspace, { ...thought, revision: 1 })).status).toBe(
      409,
    );
    expect((await post(trash, { action: "restore", id: old.id })).status).toBe(
      409,
    );
    const planId = crypto.randomUUID();
    await journal.updatePlan({
      action: "create",
      id: planId,
      setup: {
        title: "Market plan",
        symbol: "EURUSD",
        direction: "long",
        entryCondition: "Study",
      },
      review: { status: "missed", outcome: { closedAt, netR: 5, risk: 100 } },
    });
    const watch = {
      record: "watchlist",
      start: "2026-11-23",
      input: {
        outlook: "Weekly context",
        review: "",
        items: [
          {
            symbol: "EURUSD",
            narrative: "bullish",
            notes: "Track a setup",
            planIds: [planId],
            outcome: "pending",
            review: "",
            screenshotIds: [],
          },
        ],
      },
    };
    expect((await post(workspace, watch)).status).toBe(200);
    expect(
      (
        await post(workspace, {
          ...watch,
          revision: 1,
          input: {
            ...watch.input,
            review: "One missed opportunity",
            grade: "C",
            items: [{ ...watch.input.items[0], outcome: "missed" }],
          },
        })
      ).status,
    ).toBe(200);
    const nextWatch = {
      record: "watchlist",
      start: "2026-11-30",
      input: { outlook: "Plan ahead", review: "", items: [] },
    };
    expect((await post(workspace, nextWatch)).status).toBe(200);
    expect((await post(workspace, nextWatch)).status).toBe(409);
    const miss = {
      record: "missed",
      id: crypto.randomUUID(),
      input: {
        ...tradeDetails,
        missedAt: openedAt,
        reason: "distraction",
        planId,
        outcome: { closedAt, netR: 2, risk: 25 },
        screenshotIds: [],
      },
    };
    expect((await post(workspace, miss)).status).toBe(200);
    expect(
      (await post(workspace, { ...miss, id: crypto.randomUUID() })).status,
    ).toBe(409);
    let state = await journal.read();
    expect(
      comparePlanPerformance({
        ...state,
        missedTrades: state.workspace.missedTrades,
      }).cash.missed,
    ).toBe(50);
    await journal.updateTrash({
      action: "move",
      kind: TRASH_KIND.MISSED,
      key: miss.id,
      revision: 1,
    });
    state = await journal.read();
    expect(state.workspace.missedTrades).toEqual([]);
    expect(state.workspace.watchlists).toEqual([
      expect.objectContaining({
        start: watch.start,
        revision: 2,
        review: "One missed opportunity",
        grade: "C",
        items: [
          expect.objectContaining({ outcome: "missed", planIds: [planId] }),
        ],
      }),
      { start: nextWatch.start, revision: 1, ...nextWatch.input },
    ]);
    expect(state.workspace.thoughts[0].revision).toBe(2);
    expect(state.workspace.thoughts[0].text).toBe("New thought");

    const note = workspaceCommand.parse({
      record: "learning",
      id: crypto.randomUUID(),
      input: {
        kind: "note",
        title: "Lesson",
        body: "Saved",
        completed: false,
      },
    });
    await journal.updateWorkspace(note);
    if (note.record !== "learning") throw new Error("Unexpected note command");
    const noteDeleted = await post(trash, {
      action: "move",
      kind: TRASH_KIND.LEARNING,
      key: note.id,
      revision: 1,
    });
    const buried = journalSchema
      .parse(noteDeleted.body)
      .trash.find(({ kind }) => kind === TRASH_KIND.LEARNING)!;
    expect(
      (await post(trash, { action: "restore", id: buried.id })).status,
    ).toBe(200);
    expect((await journal.read()).workspace.learning[0].body).toBe("Saved");
  });
});

test("updates a legacy missed trade with strategy context and preserves its historical setup", async () => {
  await withJournal(async (journal, baseUrl) => {
    const workspace = baseUrl + JOURNAL_ROUTES.workspace;
    const trash = baseUrl + JOURNAL_ROUTES.trash;
    const { symbol, direction } = tradeDetails;
    const miss = {
      record: "missed",
      id: crypto.randomUUID(),
      input: {
        symbol,
        direction,
        missedAt: openedAt,
        reason: "distraction",
        notes: "",
        outcome: null,
        screenshotIds: [],
      },
    };
    expect((await post(workspace, miss)).status).toBe(200);
    expect(
      (await journal.read()).workspace.missedTrades[0].playbook,
    ).toBeUndefined();

    const bookId = crypto.randomUUID();
    const setupId = crypto.randomUUID();
    const metadata = {
      title: "Liquidity",
      status: "active",
      overview: "",
      notes: "",
      limits: {},
    };
    const rules = {
      setups: [
        { id: setupId, name: "London sweep", description: "", rules: [] },
      ],
      filters: [],
      management: [],
    };
    await journal.updatePlaybook(
      playbookCommand.parse({ action: "create", id: bookId, metadata, rules }),
    );
    const context = {
      playbook: { id: bookId, setupId },
      style: "Intraday",
      timeframe: "M15",
      session: TRADE_SESSION.LONDON,
      entryType: ENTRY_TYPE.LIMIT,
      limitEntryTest: false,
    };
    const edit = { ...miss, revision: 1, input: { ...miss.input, ...context } };
    expect(
      (
        await post(workspace, {
          ...edit,
          input: {
            ...edit.input,
            playbook: { id: bookId, setupId: crypto.randomUUID() },
          },
        })
      ).status,
    ).toBe(HTTP_STATUS.UNPROCESSABLE_CONTENT);
    expect((await post(workspace, edit)).status).toBe(200);
    expect((await journal.read()).workspace.missedTrades[0]).toMatchObject({
      ...context,
      playbook: {
        ...context.playbook,
        recordedRules: { setupName: "London sweep" },
      },
      revision: 2,
    });

    await journal.updatePlaybook(
      playbookCommand.parse({
        action: "edit",
        id: bookId,
        revision: 1,
        metadata,
        rules: {
          ...rules,
          setups: [
            { ...rules.setups[0], id: crypto.randomUUID(), name: "New setup" },
          ],
        },
      }),
    );
    const moved = await post(trash, {
      action: "move",
      kind: TRASH_KIND.PLAYBOOK,
      key: bookId,
      revision: 2,
    });
    expect(moved.status).toBe(200);
    const bookTrash = journalSchema.parse(moved.body).trash[0];
    expect(
      (await post(trash, { action: "purge", id: bookTrash.id })).status,
    ).toBe(409);
    expect(
      (
        await post(workspace, {
          ...edit,
          revision: 2,
          input: { ...edit.input, notes: "Reviewed" },
        })
      ).status,
    ).toBe(200);
    expect(
      (await journal.read()).workspace.missedTrades[0].playbook?.recordedRules
        ?.setupName,
    ).toBe("London sweep");
  });
});

test("preserves a weekly market review, its outcomes, chart and linked missed trades through trash", async () => {
  await withJournal(async (journal, baseUrl) => {
    const work = baseUrl + JOURNAL_ROUTES.workspace;
    const trash = baseUrl + JOURNAL_ROUTES.trash;
    const reviewId = crypto.randomUUID();
    const chart = crypto.randomUUID();
    const input = {
      symbol: "xauusd",
      start: "2026-11-30",
      timeframe: "h1",
      days: ["Sweep", "", "Confirmation", "", "Continuation", "", ""],
      summary: "Weekly structure",
      question: "Compare PDL tests",
      outcomes: { tp: 6, sl: 3, be: 1 },
      screenshotIds: [chart],
    };
    const review = { record: "market-review", id: reviewId, input };
    expect(
      (
        await post(work, {
          ...review,
          input: { ...input, start: "2026-12-01" },
        })
      ).status,
    ).toBe(422);
    await journal.updateWorkspace(
      workspaceCommand.parse(review),
      new Map([[chart, png]]),
    );
    expect((await journal.read()).workspace.marketReviews[0]).toMatchObject({
      id: reviewId,
      symbol: "XAUUSD",
      timeframe: "H1",
      days: input.days,
      outcomes: input.outcomes,
      revision: 1,
    });

    const miss = {
      record: "missed",
      id: crypto.randomUUID(),
      input: {
        symbol: "XAUUSD",
        direction: "long",
        missedAt: "2026-12-02T10:00:00Z",
        reason: "timing",
        notes: "",
        timeframe: "M5",
        marketReviewId: reviewId,
        outcome: null,
        screenshotIds: [],
      },
    };
    expect(
      (
        await post(work, {
          ...miss,
          input: { ...miss.input, marketReviewId: crypto.randomUUID() },
        })
      ).status,
    ).toBe(422);
    expect((await post(work, miss)).status).toBe(200);
    const secondMiss = {
      ...miss,
      id: crypto.randomUUID(),
      input: { ...miss.input, timeframe: "M15" },
    };
    expect((await post(work, secondMiss)).status).toBe(200);
    expect((await journal.read()).workspace.missedTrades).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ marketReviewId: reviewId, timeframe: "M5" }),
        expect.objectContaining({ marketReviewId: reviewId, timeframe: "M15" }),
      ]),
    );

    const moved = await post(trash, {
      action: "move",
      kind: TRASH_KIND.MARKET_REVIEW,
      key: reviewId,
      revision: 1,
    });
    expect(moved.status).toBe(200);
    const archived = journalSchema.parse(moved.body).trash[0];
    expect(
      (await post(trash, { action: "purge", id: archived.id })).status,
    ).toBe(409);
    expect(
      (
        await post(work, {
          ...miss,
          revision: 1,
          input: { ...miss.input, notes: "Still linked" },
        })
      ).status,
    ).toBe(200);
    expect(
      (await post(trash, { action: "restore", id: archived.id })).status,
    ).toBe(200);
    expect((await journal.read()).workspace.marketReviews[0]).toMatchObject({
      id: reviewId,
      revision: 2,
      outcomes: input.outcomes,
    });
    expect(Buffer.from((await journal.readScreenshot(chart))!.bytes)).toEqual(
      png,
    );
    expect(
      (
        await post(work, {
          ...review,
          revision: 2,
          input: { ...input, timeframe: undefined },
        })
      ).status,
    ).toBe(200);
    const updated = (await journal.read()).workspace;
    expect(updated.marketReviews[0].timeframe).toBeUndefined();
    expect(updated.missedTrades).toHaveLength(2);
  });
});

test("saves and restores BE reviews alongside a missed entry for the same plan", async () => {
  await withJournal(async (journal, baseUrl) => {
    const workspace = baseUrl + JOURNAL_ROUTES.workspace;
    const trash = baseUrl + JOURNAL_ROUTES.trash;
    const planId = crypto.randomUUID();
    await journal.updatePlan({
      action: "create",
      id: planId,
      setup: {
        title: "Market plan",
        symbol: "EURUSD",
        direction: "long",
        entryCondition: "Study",
      },
    });
    const command = {
      record: "missed",
      id: crypto.randomUUID(),
      input: {
        symbol: "EURUSD",
        direction: "long",
        missedAt: openedAt,
        reason: "be-saved-stop",
        planId,
        notes: "",
        outcome: { closedAt, netR: -1, risk: 25 },
        screenshotIds: [],
      },
    };
    expect(
      (
        await post(workspace, {
          ...command,
          input: { ...command.input, outcome: { closedAt, netR: 1, risk: 25 } },
        })
      ).status,
    ).toBe(HTTP_STATUS.UNPROCESSABLE_CONTENT);
    expect((await post(workspace, command)).status).toBe(200);
    const removed = await post(trash, {
      action: "move",
      kind: TRASH_KIND.MISSED,
      key: command.id,
      revision: 1,
    });
    expect(removed.status).toBe(200);
    const other = {
      ...command,
      id: crypto.randomUUID(),
      input: {
        ...command.input,
        reason: "fear",
        outcome: { closedAt, netR: 2, risk: 25 },
      },
    };
    expect((await post(workspace, other)).status).toBe(200);
    const entry = journalSchema.parse(removed.body).trash[0];
    expect(
      (await post(trash, { action: "restore", id: entry.id })).status,
    ).toBe(200);
    const state = await journal.read();
    const missedTrades = state.workspace.missedTrades;
    expect(missedTrades).toHaveLength(2);
    expect(summarizeBreakevenReviews(missedTrades).total).toMatchObject({
      count: 1,
      effectR: 1,
      effectCents: 2500,
    });
    expect(comparePlanPerformance({ ...state, missedTrades }).cash.missed).toBe(
      50,
    );
  });
});

test("saves inline task changes and combines existing daily thoughts and screenshots", async () => {
  await withJournal(async (journal, baseUrl) => {
    const workspace = baseUrl + JOURNAL_ROUTES.workspace;
    const trash = baseUrl + JOURNAL_ROUTES.trash;
    const day = "2026-11-26";
    const image = crypto.randomUUID();
    const task = {
      id: crypto.randomUUID(),
      text: "Check the calendar",
      done: false,
    };
    await journal.updateWorkspace(
      workspaceCommand.parse({
        record: "thought",
        day,
        input: { text: "Wait for London.", screenshotIds: [image] },
      }),
      new Map([[image, png]]),
    );
    const preparation = {
      record: "preparation",
      kind: "day",
      start: day,
      input: {
        outlook: "Watch the prior low.",
        news: "USD release.",
        watch: "A retest.",
        alerts: "Prior day range",
        study: "Review execution",
        tasks: [task],
      },
    };
    expect((await post(workspace, preparation)).status).toBe(200);

    const toggle = {
      ...preparation,
      revision: 1,
      input: { ...preparation.input, tasks: [{ ...task, done: true }] },
    };
    expect((await post(workspace, toggle)).status).toBe(200);
    expect((await post(workspace, toggle)).status).toBe(409);
    const afterToggle = await journal.read();
    expect(afterToggle.workspace.preparations[0].tasks).toEqual([
      { ...task, done: true },
    ]);
    expect(afterToggle.workspace.thoughts[0].screenshotIds).toEqual([image]);

    const moving = {
      action: "move",
      kind: TRASH_KIND.PREPARATION,
      key: "day:" + day,
      revision: 2,
    };
    expect(
      (await post(trash, { ...moving, legacyThoughtRevision: 2 })).status,
    ).toBe(409);
    const removed = await post(trash, { ...moving, legacyThoughtRevision: 1 });
    expect(removed.status).toBe(200);
    const deleted = journalSchema.parse(removed.body);
    expect(deleted.workspace.preparations).toEqual([]);
    expect(deleted.workspace.thoughts).toEqual([]);
    expect(deleted.trash.map(({ kind }) => kind)).toEqual([
      TRASH_KIND.PREPARATION,
      TRASH_KIND.THOUGHT,
    ]);
    for (const { id } of deleted.trash) {
      expect((await post(trash, { action: "restore", id })).status).toBe(200);
    }

    const merged = {
      ...preparation,
      revision: 3,
      legacyThoughtRevision: 2,
      input: {
        outlook: "Wait for London.\n\nWatch the prior low.",
        news: preparation.input.news,
        watch: preparation.input.watch,
        tasks: [{ ...task, done: true }],
        screenshotIds: [image],
      },
    };
    expect(
      (await post(workspace, { ...merged, legacyThoughtRevision: 1 })).status,
    ).toBe(409);
    expect((await post(workspace, merged)).status).toBe(200);
    const saved = await journal.read();
    expect(saved.workspace.thoughts).toEqual([]);
    expect(saved.workspace.preparations[0]).toMatchObject({
      ...merged.input,
      alerts: preparation.input.alerts,
      study: preparation.input.study,
      revision: 4,
    });
    const final = await post(trash, {
      ...moving,
      revision: 4,
    });
    expect(final.status).toBe(200);
    const removedId = journalSchema.parse(final.body).trash[0].id;
    expect(Buffer.from((await journal.readScreenshot(image))!.bytes)).toEqual(
      png,
    );
    expect((await post(trash, { action: "purge", id: removedId })).status).toBe(
      200,
    );
    expect(await journal.readScreenshot(image)).toBeNull();
  });
});

test("persists review breaks, excludes the matching periods, and restores eligibility", async () => {
  await withJournal(async (journal) => {
    const start = "2026-12-01";
    const end = "2026-12-31";
    const today = "2026-12-18";
    const monday = "2026-12-07";
    const day = "2026-12-16";
    const practice = [monday, day, today].map((start) => ({
      start,
      kind: "day" as const,
      revision: 1,
      outlook: "",
      news: "",
      watch: "",
      tasks: [
        {
          id: crypto.randomUUID(),
          text: "Plan",
          done: false,
          routine: "plan" as const,
        },
      ],
    }));
    const weekly = (source: Awaited<ReturnType<typeof journal.read>>) =>
      measureProgress(source, start, end, today).metrics.find(
        ({ goal }) => goal === GOAL.REVIEW,
      );

    expect(weekly(await journal.read())).toMatchObject({ total: 2, met: 0 });
    const setBreak = (
      kind: "day" | "week",
      start: string,
      reason: "sickness" | "vacation" | null,
    ) =>
      journal.updateWorkspace(
        workspaceCommand.parse({ record: "review-break", kind, start, reason }),
      );

    await setBreak("day", day, "sickness");
    await setBreak("week", monday, "vacation");
    const paused = await journal.read();
    expect(paused.workspace.reviewBreaks).toEqual({
      day: { [day]: "sickness" },
      week: { [monday]: "vacation" },
    });
    expect(paused.workspace.reports).toEqual([]);
    expect(weekly(paused)).toMatchObject({ total: 1, met: 0 });
    expect(
      routineDays(practice, start, today, paused.workspace.reviewBreaks),
    ).toEqual([{ day: today, done: false }]);

    await setBreak("week", monday, null);
    const restored = await journal.read();
    expect(weekly(restored)).toMatchObject({ total: 2, met: 0 });
    expect(
      routineDays(practice, start, today, restored.workspace.reviewBreaks),
    ).toEqual([
      { day: today, done: false },
      { day: monday, done: false },
    ]);
  });
});
