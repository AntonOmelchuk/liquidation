import {
  FED_WATCH_STATE,
  MINUTE_MS,
} from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import { useEffect, useState } from "react";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { Panel } from "../../shared/ui/layout.tsx";
import { MetricBar } from "../../shared/ui/metric-bar.tsx";
import { MetricCard, MetricGrid } from "../../shared/ui/metric-card.tsx";
import { METRIC_TONE } from "../../shared/ui/metric-constants.ts";
import { FED_WATCH_TOOL_URL, FOMC_CALENDAR_URL } from "./constants.ts";
import { useFedWatchFeed } from "./feeds.ts";
import { useMarketMessages } from "./messages.ts";

export function FedWatchPanel() {
  const { t, format } = useLocale();
  const m = useMarketMessages();
  const [now, setNow] = useState(Date.now);
  const { next } = fomcDecisionWindow(now);
  const meetingDay = next?.slice(0, 10);
  const snapshot = useFedWatchFeed(meetingDay);
  const forecast =
    snapshot?.state === FED_WATCH_STATE.READY &&
    snapshot.meetingDay === meetingDay
      ? snapshot
      : undefined;

  useEffect(() => {
    if (!next) return;
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 1_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [next]);

  const minutes = next ? Math.ceil((Date.parse(next) - now) / MINUTE_MS) : 0;
  const hours = Math.floor(minutes / 60);
  const countdown = m.fedCountdown(
    Math.floor(hours / 24),
    hours % 24,
    minutes % 60,
  );

  return (
    <Panel
      title="CME FedWatch"
      detail={
        <a
          className="record-link"
          href={FED_WATCH_TOOL_URL}
          target="_blank"
          rel="noreferrer"
        >
          {m.fedSource} ↗
        </a>
      }
    >
      <MetricGrid compact>
        <MetricCard
          label={m.fedDecision}
          value={next ? countdown : EMPTY_VALUE}
          icon="CLOCK"
          tone={METRIC_TONE.ACCENT}
          detail={
            next ? (
              <DateText value={next} withTime />
            ) : (
              <a
                className="record-link"
                href={FOMC_CALENDAR_URL}
                target="_blank"
                rel="noreferrer"
              >
                {m.fedCalendar} ↗
              </a>
            )
          }
        />
        <MetricCard
          label={m.fedHikeProbability}
          value={
            forecast
              ? format.percentage.format(forecast.hikeProbability)
              : EMPTY_VALUE
          }
          icon="TREND"
          tone={forecast ? METRIC_TONE.ACCENT : METRIC_TONE.MUTED}
          detail={
            forecast ? (
              <>
                {m.fedForecastDate} · <DateText value={forecast.asOf} />
                <MetricBar
                  segments={[
                    {
                      tone: METRIC_TONE.ACCENT,
                      ratio: forecast.hikeProbability,
                    },
                  ]}
                />
              </>
            ) : !next || snapshot ? (
              snapshot?.state === FED_WATCH_STATE.NOT_CONFIGURED ? (
                m.fedApiRequired
              ) : (
                m.fedUnavailable
              )
            ) : (
              t.loading
            )
          }
        />
      </MetricGrid>
    </Panel>
  );
}
