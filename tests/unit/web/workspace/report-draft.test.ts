import { PERIOD } from "@liquidation/domain/workspace/constants";
import { periodBounds } from "@liquidation/domain/workspace/period";
import { afterEach, expect, test, vi } from "vitest";
import {
  clearReportDraft,
  readReportDraft,
  reportDraftFrom,
  reportDraftIsBuffered,
  reportDraftKey,
  writeReportDraft,
} from "../../../../apps/web/src/features/workspace/reports/report-draft.ts";

function storage() {
  const entries = new Map<string, string>();
  const local = {
    getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => entries.set(key, value)),
    removeItem: vi.fn((key: string) => entries.delete(key)),
  };
  vi.stubGlobal("localStorage", local);
  return local;
}

afterEach(() => vi.unstubAllGlobals());

test("recovers the last edit, selected trade, grades and images by review period", () => {
  storage();
  const period = PERIOD.MONTH;
  const key = reportDraftKey(period, periodBounds(period, "2026-11-30").start);
  const reopening = reportDraftKey(
    period,
    periodBounds(period, "2026-11-01").start,
  );
  const first = reportDraftFrom();
  const draft = {
    ...first,
    token: "last-edit",
    revision: 2,
    fields: {
      ...first.fields,
      focus: "  Unfinished reflection\n",
      writtenPnl: "-2.50",
      bestTradeId: "trade-id",
    },
    assessments: [
      { id: "trade-id", grade: "A", note: "  Preserve whitespace\n" },
    ],
    images: [
      { id: "second", local: true },
      { id: "first", local: false },
    ],
  };
  expect(writeReportDraft(key, draft)).toBe(true);
  expect(readReportDraft(reopening)).toEqual(draft);
  expect(readReportDraft(reportDraftKey(period, "2026-12-01"))).toBeUndefined();
  expect(
    readReportDraft(reportDraftKey(PERIOD.WEEK, "2026-11-01")),
  ).toBeUndefined();
});

test("a save in one tab cannot clear a newer draft snapshot", () => {
  storage();
  const key = reportDraftKey(PERIOD.QUARTER, "2026-10-01");
  const older = { ...reportDraftFrom(), token: "older" };
  const newer = { ...older, token: "newer" };
  writeReportDraft(key, older);
  writeReportDraft(key, newer);
  expect(clearReportDraft(key, older)).toBe(false);
  expect(readReportDraft(key)).toEqual(newer);
  expect(clearReportDraft(key, newer)).toBe(true);
  expect(readReportDraft(key)).toBeUndefined();
});

test("buffers a draft for navigation when storage is unavailable and can retry", () => {
  const local = storage();
  const key = reportDraftKey(PERIOD.DAY, "2026-12-01");
  const draft = { ...reportDraftFrom(), token: "in-tab" };
  local.setItem.mockImplementationOnce(() => {
    throw new Error("Storage full");
  });
  expect(writeReportDraft(key, draft)).toBe(false);
  expect(reportDraftIsBuffered(key)).toBe(true);
  expect(readReportDraft(key)).toEqual(draft);
  expect(writeReportDraft(key, draft)).toBe(true);
  expect(reportDraftIsBuffered(key)).toBe(false);
  expect(clearReportDraft(key, draft)).toBe(true);
});

test("malformed drafts cannot prevent the review from opening", () => {
  const local = storage();
  const key = reportDraftKey(PERIOD.MONTH, "2026-01-01");
  local.setItem(key, '{"token":"malformed","fields":{"best":false}}');
  expect(readReportDraft(key)).toBeUndefined();
});
