import { executedPlanIds } from "@liquidation/domain/analytics/plan-performance";
import { TRASH_KIND } from "@liquidation/domain/journal/trash/constants";
import { PERIOD } from "@liquidation/domain/workspace/constants";
import {
  MARKET_REVIEW_OUTCOMES,
  marketReviewOutcomeStats,
} from "@liquidation/domain/workspace/market-review";
import {
  calendarDate,
  localDay,
  periodBounds,
  shiftDay,
} from "@liquidation/domain/workspace/period";
import type { MarketReview } from "@liquidation/domain/workspace/types";
import { useState } from "react";
import {
  MARKET_REVIEWS_HREF,
  type PAGE,
  PAGE_HASHES,
  PAGE_VIEW,
} from "../../app/constants.ts";
import { marketReviewHref } from "../../app/page.ts";
import type { Route } from "../../app/types.ts";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import { ScreenshotGallery } from "../../shared/screenshots/screenshot-gallery.tsx";
import { ICON_ACTION } from "../../shared/ui/constants.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { IconAction } from "../../shared/ui/icon-action.tsx";
import { InstrumentLabel } from "../../shared/ui/instrument-label.tsx";
import { Panel, RecordHeading } from "../../shared/ui/layout.tsx";
import { MetricCard, MetricGrid } from "../../shared/ui/metric-card.tsx";
import { METRIC_TONE } from "../../shared/ui/metric-constants.ts";
import { RecordRow } from "../../shared/ui/record-row.tsx";
import { RecordTable } from "../../shared/ui/record-table.tsx";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { JOURNAL_STATUS } from "../journal/data/constants.ts";
import { useJournal } from "../journal/data/store.ts";
import { JournalUnavailable } from "../journal/journal-unavailable.tsx";
import { DeleteRecord } from "../trash/delete-record.tsx";
import { usePlanningMessages } from "../workspace/planning/messages.ts";
import { useStatisticsMessages } from "../statistics/messages.ts";
import { MissedEditor } from "../workspace/planning/missed-editor.tsx";
import { MissedTradesTable } from "../workspace/planning/missed-trades-table.tsx";
import { MarketReviewEditor } from "./market-review-editor.tsx";
import { useBacktestMessages } from "./messages.ts";
import "./market-reviews.css";

const outcomeTone = {
  tp: METRIC_TONE.POSITIVE,
  sl: METRIC_TONE.NEGATIVE,
  be: METRIC_TONE.NEUTRAL,
} as const;

function ReviewOutcomes({ outcomes }: Pick<MarketReview, "outcomes">) {
  const b = useBacktestMessages();
  const { format } = useLocale();
  if (!outcomes)
    return (
      <Panel title={b.reviewPotentialTrades}>
        <p>{b.reviewOutcomesEmpty}</p>
      </Panel>
    );
  const { total, winRate } = marketReviewOutcomeStats(outcomes);
  return (
    <Panel title={b.reviewPotentialTrades}>
      <MetricGrid compact>
        <MetricCard
          label={b.reviewTotal}
          value={format.integer.format(total)}
        />
        <MetricCard
          label={b.reviewWinRate}
          value={
            winRate === null ? EMPTY_VALUE : format.percentage.format(winRate)
          }
          detail={b.reviewWinRateHint}
        />
        {MARKET_REVIEW_OUTCOMES.map((outcome) => (
          <MetricCard
            key={outcome}
            label={b[outcome]}
            value={format.integer.format(outcomes[outcome])}
            tone={outcomeTone[outcome]}
            detail={
              total > 0 && format.percentage.format(outcomes[outcome] / total)
            }
          />
        ))}
      </MetricGrid>
    </Panel>
  );
}

function ReviewList({ reviews }: { reviews: readonly MarketReview[] }) {
  const { t, format } = useLocale();
  const b = useBacktestMessages();
  const m = usePlanningMessages();
  const s = useStatisticsMessages();
  const misses = useJournal((state) => state.workspace.missedTrades);
  const [symbol, setSymbol] = useState("");
  const [week, setWeek] = useState("");
  const [timeframe, setTimeframe] = useState("");
  const start = week ? periodBounds(PERIOD.WEEK, week).start : "";
  const timeframes = [
    ...new Set(
      reviews.flatMap(({ timeframe }) => (timeframe ? [timeframe] : [])),
    ),
  ].sort();
  const rows = reviews
    .filter(
      (entry) =>
        entry.symbol.includes(symbol.trim().toUpperCase()) &&
        (!start || start === entry.start) &&
        (!timeframe || timeframe === entry.timeframe),
    )
    .toSorted(
      (a, b) =>
        b.start.localeCompare(a.start) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );

  return (
    <main className="layout">
      <RecordHeading
        title={b.marketReviews}
        backHref={PAGE_HASHES.backtests}
        backLabel={b.title}
        actions={
          <a className="action-link" href={marketReviewHref(PAGE_VIEW.NEW)}>
            ＋ {b.newMarketReview}
          </a>
        }
      />
      <Panel title={b.marketReviews}>
        <div className="record-field-grid market-review-filters">
          <label>
            {t.symbol}
            <input
              type="search"
              value={symbol}
              onChange={(event) => setSymbol(event.target.value)}
            />
          </label>
          <label>
            {b.reviewWeek}
            <input
              type="date"
              value={week}
              onChange={(event) => setWeek(event.target.value)}
            />
          </label>
          <SelectField
            label={b.reviewTimeframe}
            value={timeframe}
            onChange={(event) => setTimeframe(event.target.value)}
          >
            <option value="">{s.allValues}</option>
            {timeframes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </SelectField>
        </div>
        {rows.length ? (
          <RecordTable label={b.marketReviews}>
            <thead>
              <tr>
                <th scope="col">{t.symbol}</th>
                <th scope="col">{b.reviewWeek}</th>
                <th scope="col">{b.reviewTimeframe}</th>
                <th scope="col">{b.reviewPotentialTrades}</th>
                {MARKET_REVIEW_OUTCOMES.map((outcome) => (
                  <th key={outcome} scope="col" title={b[outcome]}>
                    {outcome.toUpperCase()}
                  </th>
                ))}
                <th scope="col" title={b.reviewWinRateHint}>
                  {b.reviewWinRate}
                </th>
                <th scope="col">{m.missedTrades}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((review) => {
                const href = marketReviewHref(review.id);
                const { through } = periodBounds(PERIOD.WEEK, review.start);
                const stats =
                  review.outcomes && marketReviewOutcomeStats(review.outcomes);
                return (
                  <RecordRow key={review.id} openRecord={href}>
                    <th scope="row">
                      <a className="record-link" href={href}>
                        <InstrumentLabel symbol={review.symbol} />
                      </a>
                    </th>
                    <td>
                      {format.day.formatRange(
                        calendarDate(review.start),
                        calendarDate(through),
                      )}
                    </td>
                    <td>{review.timeframe ?? EMPTY_VALUE}</td>
                    <td>
                      {stats ? format.integer.format(stats.total) : EMPTY_VALUE}
                    </td>
                    {MARKET_REVIEW_OUTCOMES.map((outcome) => {
                      const count = review.outcomes?.[outcome];
                      return (
                        <td
                          key={outcome}
                          className={count ? outcomeTone[outcome] : undefined}
                        >
                          {count === undefined
                            ? EMPTY_VALUE
                            : format.integer.format(count)}
                        </td>
                      );
                    })}
                    <td>
                      {stats?.winRate == null
                        ? EMPTY_VALUE
                        : format.percentage.format(stats.winRate)}
                    </td>
                    <td>
                      {format.integer.format(
                        misses.filter(
                          (miss) => miss.marketReviewId === review.id,
                        ).length,
                      )}
                    </td>
                  </RecordRow>
                );
              })}
            </tbody>
          </RecordTable>
        ) : (
          <p>{b.emptyMarketReviews}</p>
        )}
      </Panel>
    </main>
  );
}

function ReviewDetails({ review }: { review: MarketReview }) {
  const { format } = useLocale();
  const b = useBacktestMessages();
  const m = usePlanningMessages();
  const { trades, positions, workspace } = useJournal();
  const { start, through } = periodBounds(PERIOD.WEEK, review.start);
  const misses = workspace.missedTrades
    .filter((miss) => miss.marketReviewId === review.id)
    .toSorted((a, b) => b.missedAt.localeCompare(a.missedAt));
  const executed = executedPlanIds({ trades: trades ?? [], positions });

  return (
    <main className="layout">
      <RecordHeading
        title={<InstrumentLabel symbol={review.symbol} />}
        meta={
          <>
            {review.timeframe &&
              b.reviewTimeframe + " · " + review.timeframe + " · "}
            {format.day.formatRange(calendarDate(start), calendarDate(through))}
          </>
        }
        backHref={MARKET_REVIEWS_HREF}
        backLabel={b.marketReviews}
        actions={
          <>
            <IconAction
              icon={ICON_ACTION.EDIT}
              label={b.editMarketReview}
              href={marketReviewHref(review.id, PAGE_VIEW.EDIT)}
            />
            <DeleteRecord
              kind={TRASH_KIND.MARKET_REVIEW}
              recordKey={review.id}
              revision={review.revision}
              afterDelete={() => {
                window.location.hash = MARKET_REVIEWS_HREF;
              }}
            />
          </>
        }
      />
      <ReviewOutcomes outcomes={review.outcomes} />
      {review.screenshotIds.length > 0 && (
        <Panel title={b.marketReview}>
          <ScreenshotGallery ids={review.screenshotIds} />
        </Panel>
      )}
      {review.days.some(Boolean) && (
        <Panel title={b.reviewDays}>
          {review.days.map((notes, offset) => {
            const date = shiftDay(start, offset);
            return (
              notes && (
                <section key={date}>
                  <h3>
                    <DateText value={date} />
                  </h3>
                  <p className="record-prose">{notes}</p>
                </section>
              )
            );
          })}
        </Panel>
      )}
      {review.summary && (
        <Panel title={b.reviewSummary}>
          <p className="record-prose">{review.summary}</p>
        </Panel>
      )}
      {review.question && (
        <Panel title={b.reviewQuestion}>
          <p className="record-prose">{review.question}</p>
        </Panel>
      )}
      <Panel
        title={m.missedTrades}
        detail={
          <a
            className="action-link secondary"
            href={marketReviewHref(review.id, PAGE_VIEW.MISSED)}
          >
            ＋ {m.newMissed}
          </a>
        }
      >
        {misses.length ? (
          <MissedTradesTable records={misses} executed={executed} showContext />
        ) : (
          <p>{m.noMisses}</p>
        )}
      </Panel>
    </main>
  );
}

export default function MarketReviewsPage(
  route: Extract<
    Route,
    { page: typeof PAGE.BACKTESTS; view: typeof PAGE_VIEW.MARKET_REVIEWS }
  >,
) {
  const b = useBacktestMessages();
  const m = usePlanningMessages();
  const status = useJournal((state) => state.status);
  const reviews = useJournal((state) => state.workspace.marketReviews);
  const review = reviews.find((entry) => entry.id === route.reviewId);
  if (status !== JOURNAL_STATUS.READY || (route.reviewId && !review))
    return (
      <JournalUnavailable
        backHref={MARKET_REVIEWS_HREF}
        backLabel={b.marketReviews}
        missing={b.marketReviewMissing}
      />
    );
  if (route.reviewView === PAGE_VIEW.LIST)
    return <ReviewList reviews={reviews} />;
  if (route.reviewView === PAGE_VIEW.DETAILS && review)
    return <ReviewDetails review={review} />;
  const today = localDay(new Date().toISOString());
  if (route.reviewView === PAGE_VIEW.MISSED && review) {
    const back = marketReviewHref(review.id);
    const initialDay =
      periodBounds(PERIOD.WEEK, today).start === review.start
        ? today
        : review.start;
    return (
      <main className="layout">
        <RecordHeading
          title={m.newMissed}
          backHref={back}
          backLabel={b.marketReview}
          meta={<InstrumentLabel symbol={review.symbol} />}
        />
        <Panel title={m.missedDetail}>
          <MissedEditor
            marketReview={review}
            initialDay={initialDay}
            onClose={() => {
              window.location.hash = back;
            }}
          />
        </Panel>
      </main>
    );
  }
  const title = review ? b.editMarketReview : b.newMarketReview;
  return (
    <main className="layout">
      <RecordHeading
        title={title}
        backHref={review ? marketReviewHref(review.id) : MARKET_REVIEWS_HREF}
        backLabel={review ? b.marketReview : b.marketReviews}
      />
      <Panel title={b.marketReview}>
        <MarketReviewEditor entry={review} today={today} />
      </Panel>
    </main>
  );
}
