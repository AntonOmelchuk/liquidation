import type { Report, ReviewPeriod } from "@liquidation/domain/workspace/types";
import { useEffect, useRef, useState } from "react";
import type { ScreenshotDraft } from "../../../shared/screenshots/types.ts";
import {
  clearReportDraft,
  readReportDraft,
  reportDraftFrom,
  reportDraftIsBuffered,
  reportDraftKey,
  writeReportDraft,
} from "./report-draft.ts";
import {
  loadReportDraftFiles,
  removeReportDraftFiles,
  writeReportDraftFiles,
} from "./report-draft-files.ts";
import type { ReportDraft, ReportDraftField } from "./types.ts";

export function useReportDraft(
  period: ReviewPeriod,
  start: string,
  report?: Report,
) {
  const key = reportDraftKey(period, start);
  const [initial] = useState(
    () => readReportDraft(key) ?? reportDraftFrom(report),
  );
  const [draft, setDraft] = useState(initial);
  const current = useRef(initial);
  const [images, setImages] = useState<ScreenshotDraft[]>(() =>
    initial.images.filter(({ local }) => !local).map(({ id }) => ({ id })),
  );
  const [loadingFiles, setLoadingFiles] = useState(() =>
    initial.images.some(({ local }) => local),
  );
  const [writingFiles, setWritingFiles] = useState(false);
  const [fieldsFailed, setFieldsFailed] = useState(() =>
    reportDraftIsBuffered(key),
  );
  const [filesFailed, setFilesFailed] = useState(false);
  const fileWrite = useRef(0);

  useEffect(() => {
    if (!initial.images.some(({ local }) => local)) return;
    let mounted = true;
    void loadReportDraftFiles(initial.images).then(({ images, durable }) => {
      if (!mounted) return;
      setImages(images);
      setFilesFailed(!durable);
      setLoadingFiles(false);
    });
    return () => {
      mounted = false;
    };
  }, [initial]);

  function update(
    patch: Partial<Pick<ReportDraft, "fields" | "assessments" | "images">>,
  ) {
    const next = { ...current.current, ...patch, token: crypto.randomUUID() };
    current.current = next;
    setDraft(next);
    const written = writeReportDraft(key, next);
    setFieldsFailed(!written);
    return written;
  }

  function changeField(field: ReportDraftField, value: string) {
    const { fields } = current.current;
    if (fields[field] !== value)
      update({ fields: { ...fields, [field]: value } });
  }

  function changeAssessments(assessments: Report["assessments"]) {
    update({ assessments });
  }

  function changeImages(next: ScreenshotDraft[]) {
    const previous = current.current.images;
    const previousLocal = new Set(
      previous.filter(({ local }) => local).map(({ id }) => id),
    );
    const kept = new Set(next.map(({ id }) => id));
    const refs = next.map(({ id, file }) => ({
      id,
      local: Boolean(file) || previousLocal.has(id),
    }));
    const written = writeReportDraftFiles(next);
    setImages(next);
    const newVersion = ++fileWrite.current;
    setWritingFiles(true);
    if (update({ images: refs })) {
      void removeReportDraftFiles(previous.filter(({ id }) => !kept.has(id)));
    }
    void written.then((durable) => {
      if (fileWrite.current !== newVersion) return;
      setWritingFiles(false);
      setFilesFailed(!durable);
    });
  }

  function clear() {
    const snapshot = current.current;
    if (clearReportDraft(key, snapshot))
      void removeReportDraftFiles(snapshot.images);
  }

  const available = new Set(
    images.filter(({ file }) => file).map(({ id }) => id),
  );
  const missingFiles =
    !loadingFiles &&
    draft.images.some(({ id, local }) => local && !available.has(id));
  return {
    initial,
    draft,
    images,
    loadingFiles,
    writingFiles,
    missingFiles,
    fieldsFailed,
    filesFailed,
    changeField,
    changeAssessments,
    changeImages,
    clear,
  };
}
