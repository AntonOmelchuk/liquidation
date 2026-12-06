import {
  PERIOD,
  WEEK_LENGTH,
  WORKSPACE_RECORD,
  WORKSPACE_TEXT_LIMIT,
} from "@liquidation/domain/workspace/constants";
import {
  calendarDate,
  periodBounds,
  shiftDay,
} from "@liquidation/domain/workspace/period";
import type { MarketReview } from "@liquidation/domain/workspace/types";
import { useState } from "react";
import type { FormEvent } from "react";
import { MARKET_REVIEWS_HREF, PAGE_VIEW } from "../../app/constants.ts";
import { marketReviewHref } from "../../app/page.ts";
import { LOCALES } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import {
  collectScreenshots,
  existingScreenshots,
} from "../../shared/screenshots/draft.ts";
import { ScreenshotField } from "../../shared/screenshots/screenshot-field.tsx";
import { DateText } from "../../shared/ui/date-text.tsx";
import { InstrumentPicker } from "../../shared/ui/instrument-picker.tsx";
import { TradeTimeframeField } from "../journal/records/trade-link-fields.tsx";
import { formText } from "../workspace/form.ts";
import { useWorkspaceSave } from "../workspace/use-workspace-save.ts";
import {
  WorkspaceFeedback,
  WorkspaceSaveButton,
} from "../workspace/workspace-feedback.tsx";
import { useBacktestMessages } from "./messages.ts";

export function MarketReviewEditor({
  entry,
  today,
}: {
  entry?: MarketReview;
  today: string;
}) {
  const b = useBacktestMessages();
  const { t, language, format } = useLocale();
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [symbol, setSymbol] = useState(entry?.symbol ?? "");
  const [day, setDay] = useState(
    entry?.start ?? periodBounds(PERIOD.WEEK, today).start,
  );
  const [images, setImages] = useState(() =>
    existingScreenshots(entry?.screenshotIds),
  );
  const { save, status, saving } = useWorkspaceSave();
  const { start, through } = periodBounds(PERIOD.WEEK, day || today);
  const weekday = new Intl.DateTimeFormat(LOCALES[language], {
    weekday: "long",
    timeZone: "UTC",
  });
  const back = entry ? marketReviewHref(entry.id) : MARKET_REVIEWS_HREF;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const addMiss = submitter?.getAttribute("value") === PAGE_VIEW.MISSED;
    const input = {
      symbol,
      start,
      timeframe: formText(form, "timeframe"),
      days: Array.from({ length: WEEK_LENGTH }, (_, index) =>
        formText(form, "day-" + index),
      ),
      summary: formText(form, "summary"),
      question: formText(form, "question"),
      screenshotIds: images.map((image) => image.id),
    };
    if (
      await save(
        {
          record: WORKSPACE_RECORD.MARKET_REVIEW,
          id,
          revision: entry?.revision,
          input,
        },
        collectScreenshots([images]),
      )
    )
      window.location.hash = marketReviewHref(
        id,
        addMiss ? PAGE_VIEW.MISSED : undefined,
      );
  }

  return (
    <form className="layout" onSubmit={(event) => void submit(event)}>
      <fieldset className="planning-fields" disabled={saving}>
        <div className="record-field-grid">
          <InstrumentPicker value={symbol} onChange={setSymbol} />
          <TradeTimeframeField value={entry?.timeframe ?? "H1"} />
          <label>
            {b.reviewWeek}
            <input
              type="date"
              required
              value={day}
              onChange={(event) => setDay(event.target.value)}
            />
            <small>
              {format.day.formatRange(
                calendarDate(start),
                calendarDate(through),
              )}
            </small>
          </label>
        </div>
        <ScreenshotField
          value={images}
          onChange={setImages}
          disabled={saving}
        />
        <section className="layout">
          <h3>{b.reviewDays}</h3>
          <div className="record-field-grid">
            {Array.from({ length: WEEK_LENGTH }, (_, index) => {
              const date = shiftDay(start, index);
              return (
                <label key={index}>
                  <span>
                    {weekday.format(calendarDate(date))} ·{" "}
                    <DateText value={date} />
                  </span>
                  <textarea
                    name={"day-" + index}
                    rows={3}
                    maxLength={WORKSPACE_TEXT_LIMIT}
                    defaultValue={entry?.days[index]}
                  />
                </label>
              );
            })}
          </div>
        </section>
        <label>
          {b.reviewSummary}
          <textarea
            name="summary"
            rows={4}
            maxLength={WORKSPACE_TEXT_LIMIT}
            defaultValue={entry?.summary}
          />
        </label>
        <label>
          {b.reviewQuestion}
          <textarea
            name="question"
            rows={3}
            maxLength={WORKSPACE_TEXT_LIMIT}
            defaultValue={entry?.question}
          />
        </label>
      </fieldset>
      <WorkspaceFeedback status={status} />
      <div className="workspace-actions">
        <WorkspaceSaveButton saving={saving} />
        <button
          type="submit"
          className="secondary"
          value={PAGE_VIEW.MISSED}
          disabled={saving}
        >
          {b.saveAndAddMiss}
        </button>
        <a className="action-link secondary" href={back}>
          {t.cancel}
        </a>
      </div>
    </form>
  );
}
