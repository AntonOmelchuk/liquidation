import { isText } from "@liquidation/domain/shared/guards";
import type { Report, ReviewPeriod } from "@liquidation/domain/workspace/types";
import { REPORT_DRAFT_FIELDS, REPORT_DRAFT_KEY } from "./constants.ts";
import type { ReportDraft, ReportDraftFields } from "./types.ts";

const buffered = new Map<string, ReportDraft | null>();

export function reportDraftKey(period: ReviewPeriod, start: string) {
  return [REPORT_DRAFT_KEY, period, start].join(":");
}

export function reportDraftFrom(report?: Report): ReportDraft {
  const fields = Object.fromEntries(
    REPORT_DRAFT_FIELDS.map((field) => [field, String(report?.[field] ?? "")]),
  ) as ReportDraftFields;
  return {
    revision: report?.revision,
    fields,
    assessments: report?.assessments ?? [],
    images: report?.screenshotIds?.map((id) => ({ id, local: false })) ?? [],
  };
}

export function readReportDraft(key: string) {
  if (buffered.has(key)) return buffered.get(key) ?? undefined;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const draft = JSON.parse(raw) as ReportDraft | null;
    if (
      draft &&
      isText(draft.token) &&
      REPORT_DRAFT_FIELDS.every((field) => isText(draft.fields?.[field])) &&
      Array.isArray(draft.assessments) &&
      draft.assessments.every(
        (row) => row && isText(row.id) && isText(row.grade) && isText(row.note),
      ) &&
      Array.isArray(draft.images) &&
      draft.images.every(
        (image) =>
          image && isText(image.id) && [true, false].includes(image.local),
      ) &&
      (draft.revision === undefined ||
        (Number.isInteger(draft.revision) && draft.revision > 0))
    ) {
      return draft;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function reportDraftIsBuffered(key: string) {
  return Boolean(buffered.get(key));
}

export function writeReportDraft(key: string, draft: ReportDraft) {
  try {
    localStorage.setItem(key, JSON.stringify(draft));
    buffered.delete(key);
    return true;
  } catch {
    buffered.set(key, draft);
    return false;
  }
}

export function clearReportDraft(key: string, draft: ReportDraft) {
  if (!draft.token || readReportDraft(key)?.token !== draft.token) return false;
  try {
    localStorage.removeItem(key);
    buffered.delete(key);
  } catch {
    buffered.set(key, null);
  }
  return true;
}
