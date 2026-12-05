import { LEARNING_KIND, PERIOD } from "@liquidation/domain/workspace/constants";
import { expect, test } from "vitest";
import {
  NEW_PLAN_HREF,
  NEW_PLAYBOOK_HREF,
  PAGE,
  PAGE_VIEW,
} from "../../../../apps/web/src/app/constants.ts";
import {
  backtestSampleHref,
  highlightHref,
  missedTradeHref,
  newMissedTradeHref,
  learningHref,
  planHref,
  playbookHref,
  routeFor,
  thoughtHref,
  tradeLinksHref,
  watchlistHref,
} from "../../../../apps/web/src/app/page.ts";
import { MACRO_GUIDE_HREF } from "../../../../apps/web/src/features/market/constants.ts";

test("addresses plan creation, editing and review as independent page routes", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  expect(routeFor(NEW_PLAN_HREF)).toEqual({ page: "plans", view: "new" });
  expect(routeFor(planHref(id))).toEqual({
    page: "plans",
    view: "details",
    id,
  });
  expect(routeFor(planHref(id, "edit"))).toEqual({
    page: "plans",
    view: "edit",
    id,
  });
  expect(routeFor(planHref(id, "review"))).toEqual({
    page: "plans",
    view: "review",
    id,
  });
  expect(routeFor(planHref(id, "trades"))).toEqual({
    page: "plans",
    view: "trades",
    id,
  });
  expect(routeFor(NEW_PLAYBOOK_HREF)).toEqual({
    page: "playbooks",
    view: "new",
  });
  expect(routeFor(playbookHref(id, true))).toEqual({
    page: "playbooks",
    view: "edit",
    id,
  });
  expect(routeFor(tradeLinksHref(id))).toEqual({
    page: "journal",
    tradeId: id,
  });
});

test("opens the AI trade review at its own route", () => {
  expect(routeFor("#review")).toEqual({ page: "review" });
});

test("opens the macro explanations in the guide", () => {
  expect(routeFor(MACRO_GUIDE_HREF)).toEqual({ page: PAGE.GUIDE });
});

test("addresses the best trade list, new example and saved example independently", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  expect(routeFor(highlightHref())).toEqual({
    page: "best-trades",
    view: "list",
  });
  expect(routeFor(highlightHref("new"))).toEqual({
    page: "best-trades",
    view: "new",
  });
  expect(routeFor(highlightHref(id))).toEqual({
    page: "best-trades",
    view: "details",
    id,
  });
  expect(routeFor(highlightHref(id, true))).toEqual({
    page: "best-trades",
    view: "edit",
    id,
  });
});

test("addresses daily and weekly thoughts and watchlists by local period", () => {
  expect(routeFor(thoughtHref("2026-11-24"))).toEqual({
    page: "thoughts",
    day: "2026-11-24",
  });
  expect(routeFor(thoughtHref("2026-11-24", PERIOD.WEEK))).toEqual({
    page: "thoughts",
    period: "week",
    day: "2026-11-23",
  });
  expect(routeFor(watchlistHref("2026-11-24"))).toEqual({
    page: "watchlist",
    day: "2026-11-23",
  });
  expect(routeFor(watchlistHref("2026-12-02", PAGE_VIEW.NEW))).toEqual({
    page: "watchlist",
    day: "2026-11-30",
    view: "new",
  });
  expect(routeFor("#thoughts/2026-02-30")).toEqual({
    page: "thoughts",
    day: undefined,
  });
  expect(routeFor("#trash")).toEqual({ page: "trash" });
});

test("gives lectures and notes their own list, editor and detail routes", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  expect(routeFor("#learning")).toEqual({ page: "lectures", view: "list" });
  expect(routeFor("#lectures/new")).toEqual({ page: "lectures", view: "new" });
  expect(routeFor(learningHref(LEARNING_KIND.LESSON, id))).toEqual({
    page: "lectures",
    view: "details",
    id,
  });
  expect(routeFor(learningHref(LEARNING_KIND.NOTE, id, true))).toEqual({
    page: "notes",
    view: "edit",
    id,
  });
  expect(routeFor("#notes")).toEqual({ page: "notes", view: "list" });
});

test("opens accounts and the quarter card calendar by route", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  expect(routeFor("#accounts")).toMatchObject({ page: "accounts" });
  expect(routeFor("#accounts/" + id)).toEqual({ page: "accounts", id });
  expect(routeFor("#statistics/" + id)).toEqual({
    page: "statistics",
    account: id,
  });
  expect(routeFor("#cards/2026-10-01")).toEqual({
    page: "cards",
    day: "2026-10-01",
  });
  expect(routeFor("#reports")).toEqual({ page: "reports" });
});

test("opens the journal guide independently of journal records", () => {
  expect(routeFor("#guide")).toEqual({ page: "guide" });
});

test("opens trade recording, opening, editing and closing as full pages and exposes mistake analytics", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  expect(routeFor("#journal/new")).toEqual({ page: "journal", view: "new" });
  expect(routeFor("#journal/open")).toEqual({ page: "journal", view: "open" });
  expect(routeFor("#journal/" + id + "/edit")).toEqual({
    page: "journal",
    view: "edit",
    tradeId: id,
  });
  expect(routeFor("#journal/" + id + "/close")).toEqual({
    page: "journal",
    view: "close",
    tradeId: id,
  });
  expect(routeFor("#mistakes")).toEqual({ page: "mistakes" });
});

test("opens missed and simulated trades independently of the list", () => {
  const id = "0a047d28-0555-4dfb-b1fb-acfea3c1e577";
  const sampleId = "0a047d28-0555-4dfb-b1fb-acfea3c1e578";
  expect(routeFor(missedTradeHref(id))).toEqual({
    page: "missed-trades",
    view: "details",
    id,
  });
  expect(routeFor(missedTradeHref(id, true))).toEqual({
    page: "missed-trades",
    view: "edit",
    id,
  });
  expect(routeFor(newMissedTradeHref("2026-11-24"))).toEqual({
    page: "missed-trades",
    view: "new",
    day: "2026-11-24",
  });
  expect(routeFor(backtestSampleHref(id))).toEqual({
    page: "backtests",
    view: "samples",
    id,
    editing: true,
  });
  expect(routeFor(backtestSampleHref(id, sampleId))).toEqual({
    page: "backtests",
    view: "samples",
    id,
    sampleId,
    editing: false,
  });
  expect(routeFor(backtestSampleHref(id, sampleId, true))).toEqual({
    page: "backtests",
    view: "samples",
    id,
    sampleId,
    editing: true,
  });
});
