import {
  PERIOD,
  WEEK_LENGTH,
  WORKSPACE_RECORD,
  WORKSPACE_TEXT_LIMIT,
} from "@liquidation/domain/workspace/constants";
import {
  MARKET_REVIEW_OUTCOMES,
  marketReviewOutcomeStats,
  marketReviewOutcomesSchema,
} from "@liquidation/domain/workspace/market-review";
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
import { EMPTY_VALUE, LOCALES } from "../../shared/constants.ts";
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
  const [counts, setCounts] = useState(() => ({
    tp: entry?.outcomes?.tp.toString() ?? "",
    sl: entry?.outcomes?.sl.toString() ?? "",
    be: entry?.outcomes?.be.toString() ?? "",
  }));
  const outcomes = Object.values(counts).some(Boolean)
    ? { tp: Number(counts.tp), sl: Number(counts.sl), be: Number(counts.be) }
    : undefined;
  const checkedOutcomes = marketReviewOutcomesSchema.safeParse(outcomes);
  const stats = checkedOutcomes.success
    ? marketReviewOutcomeStats(checkedOutcomes.data)
    : undefined;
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
      timeframe: formText(form, "timeframe") || undefined,
      outcomes,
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
          <TradeTimeframeField
            label={b.reviewTimeframeOptional}
            value={entry?.timeframe}
          />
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
        <section className="layout">
          <h3>{b.reviewPotentialTrades}</h3>
          <div className="record-field-grid">
            {MARKET_REVIEW_OUTCOMES.map((outcome) => (
              <label key={outcome}>
                {b[outcome]}
                <input
                  type="number"
                  name={outcome}
                  min={0}
                  max={Number.MAX_SAFE_INTEGER}
                  step={1}
                  placeholder="0"
                  value={counts[outcome]}
                  onChange={(event) => {
                    const { value } = event.currentTarget;
                    setCounts((previous) => ({
                      ...previous,
                      [outcome]: value,
                    }));
                  }}
                />
              </label>
            ))}
          </div>
          <output className="workspace-actions">
            <span>
              {b.reviewTotal} ·{" "}
              <strong>
                {stats ? format.integer.format(stats.total) : EMPTY_VALUE}
              </strong>
            </span>
            <span>
              {b.reviewWinRate} ·{" "}
              <strong>
                {stats?.winRate == null
                  ? EMPTY_VALUE
                  : format.percentage.format(stats.winRate)}
              </strong>
            </span>
          </output>
          <small>{b.reviewWinRateHint}</small>
        </section>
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
