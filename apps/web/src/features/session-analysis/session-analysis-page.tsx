import { TRASH_KIND } from "@liquidation/domain/journal/trash/constants";
import { EURUSD, QUOTE_FX_PAIRS } from "@liquidation/domain/market/constants";
import { instrumentNewsCurrencies } from "@liquidation/domain/market/news-reminders";
import { PLAN_NARRATIVES } from "@liquidation/domain/plans/constants";
import {
  PERIOD,
  WORKSPACE_RECORD,
  WORKSPACE_TEXT_LIMIT,
} from "@liquidation/domain/workspace/constants";
import {
  SESSION_LABEL_LIMIT,
  SESSION_NOTE_FIELDS,
  SESSION_PROFILE_FIELDS,
  SESSION_ROUTINE,
} from "@liquidation/domain/workspace/session-analysis";
import type { SessionAnalysis } from "@liquidation/domain/workspace/types";
import { useState } from "react";
import type { FormEvent } from "react";
import { PAGE, PAGE_HASHES } from "../../app/constants.ts";
import { reportHref } from "../../app/page.ts";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import { useLocale } from "../../shared/messages.ts";
import { CheckboxField } from "../../shared/ui/checkbox-field.tsx";
import { DateText } from "../../shared/ui/date-text.tsx";
import { InstrumentIcons } from "../../shared/ui/instrument-picker.tsx";
import { Panel, RecordHeading } from "../../shared/ui/layout.tsx";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { JOURNAL_STATUS } from "../journal/data/constants.ts";
import { useJournal } from "../journal/data/store.ts";
import { JournalUnavailable } from "../journal/journal-unavailable.tsx";
import { useMarketCalendar } from "../market/calendar-context.tsx";
import { MACRO_GUIDE_HREF } from "../market/constants.ts";
import { useNewsReactionMessages } from "../market/history/messages.ts";
import { useMarketMessages } from "../market/messages.ts";
import { usePlanMessages } from "../plans/messages.ts";
import { useProgressMessages } from "../progress/messages.ts";
import { MarketConditionField } from "../progress/process-fields.tsx";
import { DeleteRecord } from "../trash/delete-record.tsx";
import { formText, formTexts } from "../workspace/form.ts";
import { useWorkspaceSave } from "../workspace/use-workspace-save.ts";
import {
  WorkspaceFeedback,
  WorkspaceSaveButton,
} from "../workspace/workspace-feedback.tsx";
import { useSessionAnalysisMessages } from "./messages.ts";
import { RateComparisonFields, readSessionRates } from "./rate-comparison.tsx";
import {
  SessionCalendar,
  SessionMacro,
  SessionPriceReaction,
} from "./session-market-context.tsx";
import "./session-analysis.css";

const root = PAGE_HASHES[PAGE.SESSION_ANALYSIS];
const analysisHref = (id: string) => root + "/" + id;

function analysisTopic(entry: SessionAnalysis) {
  return entry.title || entry.calendar?.event.name;
}

function AnalysisEditor({
  entry,
  today,
}: {
  entry?: SessionAnalysis;
  today: string;
}) {
  const m = useSessionAnalysisMessages();
  const progress = useProgressMessages();
  const p = usePlanMessages();
  const news = useNewsReactionMessages();
  const { save, status, saving } = useWorkspaceSave();
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [revision, setRevision] = useState(entry?.revision);
  const [day, setDay] = useState(entry?.day ?? today);
  const [symbol, setSymbol] = useState(entry?.symbol ?? EURUSD);
  const [calendar, setCalendar] = useState(entry?.calendar);
  const [macro, setMacro] = useState(entry?.macro);
  const profileHelp: Partial<
    Record<(typeof SESSION_PROFILE_FIELDS)[number], string>
  > = {
    poc: m.pocHelp,
    migration: m.migrationHelp,
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const saved = await save({
      record: WORKSPACE_RECORD.SESSION_ANALYSIS,
      id,
      revision,
      input: {
        day,
        symbol,
        title: formText(data, "topic"),
        marketCondition: formText(data, "marketCondition") || undefined,
        routine: data.getAll("routine"),
        rates: readSessionRates(data, entry?.rates),
        calendar,
        macro,
        bias: formText(data, "bias") || undefined,
        notes: formTexts(data, SESSION_NOTE_FIELDS),
      },
    });
    if (!saved) return;
    if (entry) {
      setRevision(
        useJournal
          .getState()
          .workspace.sessionAnalyses.find((item) => item.id === id)?.revision,
      );
    } else {
      window.location.hash = analysisHref(id);
    }
  }

  function field(name: (typeof SESSION_NOTE_FIELDS)[number], help?: string) {
    return (
      <label key={name}>
        {m[name]}
        <textarea
          name={name}
          defaultValue={entry?.notes[name]}
          maxLength={WORKSPACE_TEXT_LIMIT}
          placeholder={help}
          rows={2}
        />
      </label>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="layout">
      <fieldset className="layout session-editor" disabled={saving}>
        <Panel title={m.context}>
          <div className="session-fields session-context-fields">
            <label>
              {m.date}
              <input
                type="date"
                required
                value={day}
                onChange={(event) => setDay(event.currentTarget.value)}
              />
            </label>
            <SelectField
              label={m.pair}
              value={symbol}
              onChange={(event) => {
                const pair = event.currentTarget.value;
                setSymbol(pair);
                if (
                  calendar &&
                  !instrumentNewsCurrencies(pair).includes(
                    calendar.event.currency,
                  )
                )
                  setCalendar(undefined);
              }}
            >
              {QUOTE_FX_PAIRS.map(({ symbol }) => (
                <option value={symbol} key={symbol}>
                  {symbol}
                </option>
              ))}
            </SelectField>
            <label>
              {m.topic}
              <input
                name="topic"
                defaultValue={entry?.title}
                maxLength={SESSION_LABEL_LIMIT}
              />
            </label>
            <div>
              <MarketConditionField
                forSession
                initial={entry?.marketCondition}
              />
              <small>{progress.conditionHelp}</small>
            </div>
          </div>
          <div className="session-routine">
            {SESSION_ROUTINE.map((item) => (
              <CheckboxField
                name="routine"
                value={item}
                defaultChecked={entry?.routine.includes(item)}
                key={item}
              >
                {m.routine[item]}
              </CheckboxField>
            ))}
          </div>
          <div className="session-columns">
            <SessionCalendar
              day={day}
              symbol={symbol}
              value={calendar}
              onChange={setCalendar}
            />
            <SessionMacro reading={macro} onCapture={setMacro} />
          </div>
        </Panel>
        <RateComparisonFields symbol={symbol} values={entry?.rates} />
        <div className="session-columns session-phases">
          <Panel title={m.before}>
            <div className="session-fields">
              {field("dxy")}
              {field("flows")}
              {field("hawkish")}
              {field("dovish")}
              {field("pricedIn")}
              <SelectField
                name="bias"
                label={m.bias}
                defaultValue={entry?.bias ?? ""}
              >
                <option value="">{EMPTY_VALUE}</option>
                {PLAN_NARRATIVES.map((bias) => (
                  <option key={bias} value={bias}>
                    {p[bias]}
                  </option>
                ))}
              </SelectField>
            </div>
          </Panel>
          <Panel
            title={m.after}
            detail={<a href={PAGE_HASHES[PAGE.NEWS_REACTIONS]}>{news.nav} →</a>}
          >
            <div className="layout">
              {field("conclusion")}
              {field("reaction")}
              {calendar && (
                <SessionPriceReaction
                  key={calendar.event.id + ":" + symbol}
                  event={calendar.event}
                  symbol={symbol}
                />
              )}
              {field("setup")}
            </div>
          </Panel>
        </div>
        <Panel title={m.profile}>
          <div className="session-fields session-profile">
            {SESSION_PROFILE_FIELDS.map((name) =>
              field(name, profileHelp[name]),
            )}
          </div>
        </Panel>
      </fieldset>
      <div>
        <WorkspaceFeedback status={status} />
        <div className="workspace-actions">
          <WorkspaceSaveButton saving={saving} />
          <a
            className="action-link secondary"
            href={reportHref(PERIOD.WEEK, day || today)}
          >
            {m.weeklyReview}
          </a>
          {entry && (
            <DeleteRecord
              kind={TRASH_KIND.SESSION_ANALYSIS}
              recordKey={entry.id}
              revision={entry.revision}
              recordLabel={analysisTopic(entry) ?? entry.symbol}
              afterDelete={() => {
                window.location.hash = root;
              }}
              disabled={saving}
            />
          )}
        </div>
      </div>
    </form>
  );
}

export default function SessionAnalysisPage({ id }: { id?: string }) {
  const m = useSessionAnalysisMessages();
  const market = useMarketMessages();
  const { t } = useLocale();
  const { today } = useMarketCalendar();
  const ready = useJournal((state) => state.status === JOURNAL_STATUS.READY);
  const analyses = useJournal((state) => state.workspace.sessionAnalyses);
  const entry = analyses.find((item) => item.id === id);
  if (!ready || (id && !entry)) {
    return (
      <JournalUnavailable
        backHref={root}
        backLabel={m.title}
        missing={m.missing}
      />
    );
  }
  return (
    <main className="workspace-page session-analysis-page">
      <RecordHeading
        key={id ?? root}
        title={m.title}
        backHref={PAGE_HASHES.journal}
        backLabel={t.backJournal}
        actions={
          <>
            <a className="record-link" href={MACRO_GUIDE_HREF}>
              {market.macroGuide}
            </a>
            {entry && (
              <a className="action-link secondary" href={root}>
                ＋ {m.create}
              </a>
            )}
          </>
        }
      />
      <div className="layout">
        {analyses.length > 0 && (
          <details className="panel session-history">
            <summary>
              {m.history} · {analyses.length}
            </summary>
            <ul className="workspace-history">
              {analyses
                .toSorted((a, b) => b.day.localeCompare(a.day))
                .map((item) => (
                  <li key={item.id}>
                    <a
                      className="session-history-link"
                      href={analysisHref(item.id)}
                      aria-current={item.id === id ? "page" : undefined}
                    >
                      <DateText value={item.day} />
                      <span className="instrument-label">
                        <InstrumentIcons symbol={item.symbol} />
                        {item.symbol}
                      </span>
                      {analysisTopic(item) && (
                        <span>{analysisTopic(item)}</span>
                      )}
                    </a>
                  </li>
                ))}
            </ul>
          </details>
        )}
        <AnalysisEditor key={id ?? root} entry={entry} today={today} />
      </div>
    </main>
  );
}
