import {
  CALENDAR_STATE,
  FORECAST_RESULT,
  MINUTE_MS,
  PERCENT_READING_UNIT,
  PERCENT_TO_BASIS_POINTS,
} from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import {
  eurUsdReleases,
  nextEcbDecision,
} from "@liquidation/domain/market/macro";
import { compareForecast } from "@liquidation/domain/market/release-surprise";
import { useId } from "react";
import { PAGE, PAGE_HASHES } from "../../app/constants.ts";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { formatCompactDay } from "../../shared/format.ts";
import { useLocale } from "../../shared/messages.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { InfoTip } from "../../shared/ui/info-tip.tsx";
import { InstrumentIcons } from "../../shared/ui/instrument-picker.tsx";
import { Skeleton } from "../../shared/ui/skeleton.tsx";
import type { InfoTipProps } from "../../shared/ui/types.ts";
import { useSessionAnalysisMessages } from "../session-analysis/messages.ts";
import { useMarketCalendar } from "./calendar-context.tsx";
import {
  BUNDESBANK_YIELDS_URL,
  ECB_CALENDAR_URL,
  FED_ODDS_SOURCE_URL,
  FOMC_CALENDAR_URL,
  MACRO_GUIDE_HREF,
  TREASURY_YIELDS_URL,
} from "./constants.ts";
import { useMacroFeed } from "./feeds.ts";
import { useMarketMessages } from "./messages.ts";
import "./macro-strip.css";

const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MINUTES_PER_DAY = MINUTES_PER_HOUR * HOURS_PER_DAY;

function MacroCellHeading({ label, text }: InfoTipProps) {
  return (
    <div className="macro-cell-heading">
      <h3>{label}</h3>
      <InfoTip label={label} text={text} />
    </div>
  );
}

function MacroSkeleton() {
  return (
    <div className="macro-loading">
      <Skeleton className="macro-value" />
      <Skeleton />
      <Skeleton />
    </div>
  );
}

export function MacroStrip() {
  const heading = useId();
  const { format } = useLocale();
  const m = useMarketMessages();
  const session = useSessionAnalysisMessages();
  const { feed, now, today } = useMarketCalendar();
  const { upcoming, latest } = eurUsdReleases(feed?.events ?? [], now, today);
  const comparison = latest && compareForecast(latest);
  const result = useMacroFeed();
  const awaitingSnapshot = result === undefined;
  const awaitingCalendar = feed === undefined;
  const { spread2y, us10y, fedRate, ecbRate, fedOdds } = result?.data ?? {};
  const nextFed = fomcDecisionWindow(now).next;
  const odds =
    fedOdds?.meetingDay === nextFed?.slice(0, 10) ? fedOdds : undefined;
  const number = (value: number) =>
    (value > 0 ? "+" : "") + format.price.format(value);
  const rate = (value: number) => format.money.format(value) + "%";
  const probability = (value: number | null) =>
    value === null ? EMPTY_VALUE : format.percentage.format(value);
  const isStale = (stale: boolean) => stale || result?.failed === true;
  const daily = (value: number | null) =>
    value === null ? EMPTY_VALUE : number(value) + " " + m.macroBps;
  const oddsChange =
    odds?.dailyChange == null
      ? null
      : Math.round(odds.dailyChange * PERCENT_TO_BASIS_POINTS ** 2) /
        PERCENT_TO_BASIS_POINTS;
  const surprise =
    comparison && comparison.result !== FORECAST_RESULT.MISSING
      ? number(comparison.difference) +
        (comparison.unit === PERCENT_READING_UNIT
          ? " " + m.macroPercentagePoints
          : comparison.unit)
      : EMPTY_VALUE;
  const minutes = nextFed
    ? Math.max(0, Math.ceil((Date.parse(nextFed) - now) / MINUTE_MS))
    : 0;
  const countdown = m.macroCountdown(
    Math.floor(minutes / MINUTES_PER_DAY),
    Math.floor((minutes % MINUTES_PER_DAY) / MINUTES_PER_HOUR),
    minutes % MINUTES_PER_HOUR,
  );
  const decisions = [
    {
      name: m.macroFed,
      url: FOMC_CALENDAR_URL,
      decision: nextFed,
      snapshot: fedRate,
      value: fedRate && rate(fedRate.lower) + " – " + rate(fedRate.upper),
    },
    {
      name: m.macroEcb,
      url: ECB_CALENDAR_URL,
      decision: nextEcbDecision(now),
      snapshot: ecbRate,
      value: ecbRate && rate(ecbRate.value),
    },
  ];
  const yields = [
    {
      help: m.macroHelp.spread,
      snapshot: spread2y,
      value: spread2y && number(spread2y.value) + " " + m.macroBps,
      weekly: spread2y ? daily(spread2y.weeklyChangeBps) : undefined,
    },
    {
      help: m.macroHelp.us10y,
      snapshot: us10y,
      value: us10y && rate(us10y.value),
    },
  ];

  return (
    <section className="macro-strip" aria-labelledby={heading}>
      <div className="macro-heading">
        <h2 id={heading}>{m.macroTitle}</h2>
        <div className="macro-heading-links">
          <a className="record-link" href={MACRO_GUIDE_HREF}>
            {m.macroGuide}
          </a>
          <a className="record-link" href={PAGE_HASHES[PAGE.SESSION_ANALYSIS]}>
            {session.title} →
          </a>
        </div>
      </div>
      {(awaitingSnapshot || awaitingCalendar) && (
        <span className="visually-hidden" role="status">
          {m.macroLoading}
        </span>
      )}
      <div className="macro-grid">
        <div className="macro-cell macro-release" aria-busy={awaitingCalendar}>
          <MacroCellHeading {...m.macroHelp.next} />
          {upcoming ? (
            <>
              <div className="macro-release-name">
                <span className="symbol-text macro-currency">
                  <InstrumentIcons symbol={upcoming.currency} />
                  {upcoming.currency}
                </span>
                <strong>{upcoming.name}</strong>
              </div>
              <div className="macro-meta">
                <DateText value={upcoming.at} withTime />
                <span>
                  {m.forecast} <b>{upcoming.forecast || EMPTY_VALUE}</b>
                </span>
                <span>
                  {m.previous} <b>{upcoming.previous || EMPTY_VALUE}</b>
                </span>
              </div>
            </>
          ) : awaitingCalendar ? (
            <MacroSkeleton />
          ) : (
            <p className="macro-meta">
              {feed?.state === CALENDAR_STATE.UNAVAILABLE
                ? m.calendarError
                : m.macroNoUpcoming}
            </p>
          )}
          {feed?.state === CALENDAR_STATE.STALE && (
            <small className="macro-stale">{m.macroStale}</small>
          )}
        </div>
        {yields.map(({ help, snapshot, value, weekly }) => (
          <div
            className="macro-cell"
            key={help.label}
            aria-busy={awaitingSnapshot}
          >
            <MacroCellHeading {...help} />
            {snapshot ? (
              <>
                <strong className="macro-value">{value}</strong>
                <div className="macro-meta">
                  <span>
                    {m.macroDaily} <b>{daily(snapshot.dailyChangeBps)}</b>
                  </span>
                  {weekly && (
                    <span>
                      {m.macroWeekly} <b>{weekly}</b>
                    </span>
                  )}
                </div>
                <div className="macro-meta">
                  {weekly && spread2y ? (
                    <>
                      <a
                        href={TREASURY_YIELDS_URL}
                        target="_blank"
                        rel="noreferrer"
                      >
                        US {rate(spread2y.us)}
                      </a>
                      <a
                        href={BUNDESBANK_YIELDS_URL}
                        target="_blank"
                        rel="noreferrer"
                      >
                        DE {rate(spread2y.germany)}
                      </a>
                    </>
                  ) : (
                    <a
                      href={TREASURY_YIELDS_URL}
                      target="_blank"
                      rel="noreferrer"
                    >
                      U.S. Treasury
                    </a>
                  )}
                  <DateText value={snapshot.day} />
                </div>
                {isStale(snapshot.stale) && (
                  <small className="macro-stale">{m.macroStale}</small>
                )}
              </>
            ) : awaitingSnapshot ? (
              <MacroSkeleton />
            ) : (
              <p className="macro-meta">{m.macroUnavailable}</p>
            )}
          </div>
        ))}
        <div className="macro-cell" aria-busy={awaitingSnapshot}>
          <MacroCellHeading {...m.macroHelp.policy} />
          <div className="macro-rates">
            {decisions.map(({ name, url, value, decision, snapshot }) => (
              <div key={name}>
                <div className="macro-policy-value">
                  <a href={url} target="_blank" rel="noreferrer">
                    {name}
                  </a>
                  {awaitingSnapshot ? (
                    <Skeleton className="macro-rate-placeholder" />
                  ) : (
                    <b
                      title={
                        snapshot ? formatCompactDay(snapshot.day) : undefined
                      }
                    >
                      {value ?? EMPTY_VALUE}
                    </b>
                  )}
                </div>
                <div className="macro-meta">
                  {decision && <DateText value={decision} withTime />}
                  {snapshot && isStale(snapshot.stale) && (
                    <small className="macro-stale">{m.macroStale}</small>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="macro-cell macro-odds" aria-busy={awaitingSnapshot}>
          <MacroCellHeading {...m.macroHelp.odds} />
          {odds ? (
            <>
              <div className="macro-odds-value">
                <strong className="macro-value">
                  {probability(odds.hikeProbability)}
                </strong>
                <span>
                  {m.macroHike25} <b>{probability(odds.hike25Probability)}</b>
                </span>
              </div>
              <div className="macro-meta">
                {nextFed && <b>{countdown}</b>}
                {oddsChange !== null && (
                  <span>
                    {m.macroOddsChange}{" "}
                    <b>
                      {number(oddsChange)} {m.macroPercentagePoints}
                    </b>
                  </span>
                )}
              </div>
              <div className="macro-meta">
                <a href={FED_ODDS_SOURCE_URL} target="_blank" rel="noreferrer">
                  PredictionMarketsPicks
                </a>
                <span>
                  {m.macroOddsDay} <DateText value={odds.day} />
                </span>
              </div>
              {isStale(odds.stale) && (
                <small className="macro-stale">{m.macroStale}</small>
              )}
            </>
          ) : (
            <>
              {awaitingSnapshot && <MacroSkeleton />}
              <p className="macro-meta">
                {nextFed && <b>{countdown}</b>}
                {!awaitingSnapshot && <span>{m.macroOddsUnavailable}</span>}
              </p>
            </>
          )}
        </div>
      </div>
      {latest && (
        <div className="macro-latest">
          <span>
            {m.macroHelp.latest.label}
            <InfoTip {...m.macroHelp.latest} />
          </span>
          <b>
            {latest.currency} · {latest.name}
          </b>
          <DateText value={latest.at} withTime />
          <span>
            {m.actual} <b>{latest.actual}</b>
          </span>
          <span>
            {m.forecast} <b>{latest.forecast || EMPTY_VALUE}</b>
          </span>
          <span>
            {m.macroSurprise} <b>{surprise}</b>
          </span>
        </div>
      )}
    </section>
  );
}
