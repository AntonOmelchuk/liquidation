import {
  CALENDAR_STATE,
  FORECAST_RESULT,
  MARKET_PROVIDER,
  PERCENT_READING_UNIT,
} from "@liquidation/domain/market/constants";
import {
  instrumentNewsCurrencies,
  scheduledReleaseTime,
} from "@liquidation/domain/market/news-reminders";
import { compareForecast } from "@liquidation/domain/market/release-surprise";
import type { CalendarEvent } from "@liquidation/domain/market/types";
import { localDay } from "@liquidation/domain/workspace/period";
import { useId, useState } from "react";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { formatCompactDateTime } from "../../shared/format.ts";
import { useLocale } from "../../shared/messages.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { Skeleton } from "../../shared/ui/skeleton.tsx";
import { useMarketCalendar } from "../market/calendar-context.tsx";
import {
  BUNDESBANK_YIELDS_URL,
  FED_ODDS_SOURCE_URL,
  TREASURY_YIELDS_URL,
} from "../market/constants.ts";
import { useMacroFeed } from "../market/feeds.ts";
import { useMarketMessages } from "../market/messages.ts";
import { ReleaseReactionPanel } from "../market/release-reaction-panel.tsx";
import { useSessionAnalysisMessages } from "./messages.ts";
import type { CalendarReading, MacroReading } from "./types.ts";

export function SessionCalendar({
  day,
  symbol,
  value,
  onChange,
}: {
  day: string;
  symbol: string;
  value: CalendarReading;
  onChange: (value: CalendarReading) => void;
}) {
  const m = useSessionAnalysisMessages();
  const market = useMarketMessages();
  const { format } = useLocale();
  const { feed } = useMarketCalendar();
  const currencies = instrumentNewsCurrencies(symbol);
  const events = (feed?.events ?? [])
    .filter(
      (event) =>
        (event.allDayOn ?? localDay(event.at)) === day &&
        currencies.includes(event.currency),
    )
    .sort((a, b) => a.at.localeCompare(b.at));
  const event = value?.event;
  const surprise = event && compareForecast(event);
  const refreshed =
    feed?.state === CALENDAR_STATE.READY && value?.source === feed.source
      ? feed.events.find(
          (item) => item.id === event?.id && item.at === event.at,
        )
      : undefined;
  const canRefresh = Boolean(
    refreshed?.actual && refreshed.actual !== event?.actual,
  );

  return (
    <div className="session-calendar">
      <SelectField
        label={m.calendarEvent}
        value={event?.id ?? ""}
        onChange={(change) => {
          const selected = events.find(
            ({ id }) => id === change.currentTarget.value,
          );
          onChange(
            selected && feed
              ? { event: selected, source: feed.source }
              : undefined,
          );
        }}
      >
        <option value="">{m.manualEvent}</option>
        {event && !events.some(({ id }) => id === event.id) && (
          <option value={event.id}>
            {event.currency} · {event.name}
          </option>
        )}
        {events.map((item) => {
          const at = scheduledReleaseTime(item);
          return (
            <option key={item.id} value={item.id}>
              {item.currency} · {item.name}
              {at !== null ? " · " + format.clock.format(at) : ""}
            </option>
          );
        })}
      </SelectField>
      {event && value && (
        <div className="session-release">
          <small>
            {MARKET_PROVIDER[value.source]} ·{" "}
            <DateText
              value={event.allDayOn ?? event.at}
              label={
                scheduledReleaseTime(event) === null
                  ? undefined
                  : formatCompactDateTime(event.at, format.clock)
              }
            />
          </small>
          <span>
            {market.previous} <strong>{event.previous || EMPTY_VALUE}</strong>
          </span>
          <span>
            {market.forecast} <strong>{event.forecast || EMPTY_VALUE}</strong>
          </span>
          <span>
            {market.actual} <strong>{event.actual || EMPTY_VALUE}</strong>
          </span>
          {surprise && surprise.result !== FORECAST_RESULT.MISSING && (
            <span>
              {market.macroSurprise}{" "}
              <strong>
                {surprise.difference > 0 ? "+" : ""}
                {format.price.format(surprise.difference)}
                {surprise.unit === PERCENT_READING_UNIT
                  ? " " + market.macroPercentagePoints
                  : surprise.unit}
              </strong>
            </span>
          )}
          {canRefresh && refreshed && (
            <button
              className="secondary"
              type="button"
              onClick={() =>
                onChange({
                  ...value,
                  event: { ...event, actual: refreshed.actual },
                })
              }
            >
              {m.refreshActual}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function SessionPriceReaction({
  event,
  symbol,
}: {
  event: CalendarEvent;
  symbol: string;
}) {
  const market = useMarketMessages();
  const { now } = useMarketCalendar();
  const [open, setOpen] = useState(false);
  const id = useId();
  const at = scheduledReleaseTime(event);
  if (at === null || at > now) return null;
  return (
    <div>
      <button
        type="button"
        className="secondary"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {market.priceReaction}
      </button>
      {open && (
        <ReleaseReactionPanel
          event={event}
          id={id}
          now={now}
          fixedSymbol={symbol}
        />
      )}
    </div>
  );
}

export function SessionMacro({
  reading,
  onCapture,
}: {
  reading: MacroReading;
  onCapture: (value: NonNullable<MacroReading>) => void;
}) {
  const m = useSessionAnalysisMessages();
  const market = useMarketMessages();
  const { format } = useLocale();
  const feed = useMacroFeed();
  const live = feed?.data;
  const ready = Boolean(
    live && !feed?.failed && Object.values(live).some(Boolean),
  );
  const percent = (value: number) => format.money.format(value) + "%";
  const { us10y, spread2y, fedRate, ecbRate, fedOdds } = reading?.data ?? {};
  const odds = fedOdds?.hikeProbability ?? fedOdds?.hike25Probability;
  const facts = [
    {
      label: market.macroHelp.us10y.label,
      value: us10y && percent(us10y.value),
      observation: us10y,
      source: TREASURY_YIELDS_URL,
    },
    {
      label: market.macroHelp.spread.label,
      value:
        spread2y &&
        (spread2y.value > 0 ? "+" : "") +
          format.integer.format(spread2y.value) +
          " " +
          market.macroBps,
      observation: spread2y,
      source: BUNDESBANK_YIELDS_URL,
    },
    {
      label: market.macroFed,
      value: fedRate && percent(fedRate.lower) + " – " + percent(fedRate.upper),
      observation: fedRate,
      source: "https://fred.stlouisfed.org/graph/?id=DFEDTARL,DFEDTARU",
    },
    {
      label: market.macroEcb,
      value: ecbRate && percent(ecbRate.value),
      observation: ecbRate,
      source:
        "https://data.ecb.europa.eu/data/datasets/FM/FM.D.U2.EUR.4F.KR.DFR.LEV",
    },
    {
      label:
        fedOdds?.hikeProbability == null
          ? `${market.macroFed} · ${market.macroHike25}`
          : market.macroHelp.odds.label,
      value: odds == null ? undefined : format.percentage.format(odds),
      observation: fedOdds,
      meeting: fedOdds?.meetingDay,
      source: FED_ODDS_SOURCE_URL,
    },
  ];
  return (
    <div className="session-macro">
      <div className="workspace-actions">
        <button
          type="button"
          className="secondary"
          disabled={!ready}
          onClick={() =>
            live &&
            onCapture({ capturedAt: new Date().toISOString(), data: live })
          }
        >
          {m.capture}
        </button>
        {reading && (
          <small>
            {m.captured} ·{" "}
            <DateText
              value={reading.capturedAt}
              label={formatCompactDateTime(reading.capturedAt, format.clock)}
            />
          </small>
        )}
        {!feed && <Skeleton className="session-feed-loading" />}
        {feed && !ready && (
          <small role="status">{market.macroUnavailable}</small>
        )}
      </div>
      {reading && (
        <dl className="session-macro-facts">
          {facts.map(
            ({ label, observation, value, meeting, source }) =>
              observation && (
                <div key={label}>
                  <dt>
                    <a href={source} target="_blank" rel="noreferrer">
                      {label}
                    </a>
                  </dt>
                  <dd>
                    <strong>{value}</strong>
                  </dd>
                  <dd className="session-data-date">
                    <DateText value={observation.day} />
                    {meeting && (
                      <>
                        {" "}
                        · {m.horizon} <DateText value={meeting} />
                      </>
                    )}
                    {observation.stale && <> · {market.macroStale}</>}
                  </dd>
                </div>
              ),
          )}
        </dl>
      )}
    </div>
  );
}
