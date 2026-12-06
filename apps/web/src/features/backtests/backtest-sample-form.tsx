import {
  backtestCommand,
  samplePriceResult,
  sampleResult,
} from "@liquidation/domain/backtests/backtest";
import {
  BACKTEST_ACTION,
  BACKTEST_SAMPLE_FIELD,
} from "@liquidation/domain/backtests/constants";
import type { BacktestPrices } from "@liquidation/domain/backtests/types";
import { TRADE_SIDE } from "@liquidation/domain/trades/constants";
import { validPriceGeometry } from "@liquidation/domain/trades/prices";
import { useId, useState, type FormEvent } from "react";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import {
  isoToLocalDateTime,
  localDateTimeToIso,
  numericTone,
} from "../../shared/format.ts";
import { useLocale } from "../../shared/messages.ts";
import { SCREENSHOT_ERROR } from "../../shared/screenshots/constants.ts";
import {
  collectScreenshots,
  existingScreenshots,
} from "../../shared/screenshots/draft.ts";
import { useScreenshotMessages } from "../../shared/screenshots/messages.ts";
import { ScreenshotField } from "../../shared/screenshots/screenshot-field.tsx";
import { InstrumentPicker } from "../../shared/ui/instrument-picker.tsx";
import { TradeSideField } from "../../shared/ui/trade-side-field.tsx";
import { JournalRequestError } from "../journal/data/api.ts";
import { useJournal } from "../journal/data/store.ts";
import { useBacktestMessages } from "./messages.ts";
import type { BacktestSampleFormProps } from "./types.ts";

export function BacktestSampleForm({
  run,
  sample,
  finish,
}: BacktestSampleFormProps) {
  const { t, format } = useLocale();
  const b = useBacktestMessages();
  const screenshotMessages = useScreenshotMessages();
  const saveSample = useJournal((state) => state.updateBacktest);
  const [id] = useState(() => sample?.id ?? crypto.randomUUID());
  const [revision] = useState(run.revision);
  const [symbol, setSymbol] = useState(sample?.symbol ?? "");
  const [prices, setPrices] = useState<BacktestPrices>(() => ({
    direction: sample?.direction ?? TRADE_SIDE.LONG,
    entry: sample?.entry ?? NaN,
    stop: sample?.stop ?? NaN,
    exit: sample?.exit ?? NaN,
    costsR: sample?.costsR ?? 0,
  }));
  const [shots, setShots] = useState(() =>
    existingScreenshots(sample?.screenshotIds),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<
    "invalid" | "conflict" | "saveError" | typeof SCREENSHOT_ERROR.UPLOAD_LIMIT
  >();
  const costsHint = useId();
  const resultHint = useId();
  const grossR = validPriceGeometry(prices.direction, prices)
    ? samplePriceResult(prices)
    : NaN;
  const netR = sampleResult(prices);
  const showNet =
    Number.isFinite(grossR) && Number.isFinite(netR) && prices.costsR > 0;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const command = backtestCommand.safeParse({
      id: run.id,
      action: sample ? BACKTEST_ACTION.EDIT_SAMPLE : BACKTEST_ACTION.ADD_SAMPLE,
      revision,
      sample: {
        ...prices,
        id,
        symbol: data.get("symbol"),
        timeframe: String(data.get("timeframe") ?? "").trim() || undefined,
        openedAt: localDateTimeToIso(data.get("openedAt"), sample?.openedAt),
        closedAt: localDateTimeToIso(data.get("closedAt"), sample?.closedAt),
        notes: data.get("notes"),
        screenshotIds: shots.map(({ id }) => id),
      },
    });
    if (!command.success) {
      setError("invalid");
      return;
    }
    const files = collectScreenshots([shots]);
    if (!files) {
      setError(SCREENSHOT_ERROR.UPLOAD_LIMIT);
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      await saveSample(command.data, files);
      finish(id);
    } catch (failure) {
      setError(
        failure instanceof JournalRequestError && failure.status === 409
          ? "conflict"
          : "saveError",
      );
      setSaving(false);
    }
  }

  return (
    <form className="timeline-form" onSubmit={save}>
      <fieldset disabled={saving}>
        <InstrumentPicker value={symbol} onChange={setSymbol} />
        <TradeSideField
          value={sample?.direction}
          onChange={({ currentTarget }) => {
            const direction =
              currentTarget.value === TRADE_SIDE.SHORT
                ? TRADE_SIDE.SHORT
                : TRADE_SIDE.LONG;
            setPrices((current) => ({ ...current, direction }));
          }}
        />
        <label>
          {t.opened}
          <input
            name="openedAt"
            type="datetime-local"
            required
            defaultValue={
              sample ? isoToLocalDateTime(sample.openedAt) : undefined
            }
          />
        </label>
        <label>
          {t.closed}
          <input
            name="closedAt"
            type="datetime-local"
            required
            defaultValue={
              sample ? isoToLocalDateTime(sample.closedAt) : undefined
            }
          />
        </label>
        <div className="record-field-grid wide">
          {(
            [
              [BACKTEST_SAMPLE_FIELD.ENTRY, b.entryPrice],
              [BACKTEST_SAMPLE_FIELD.STOP, b.stopPrice],
              [BACKTEST_SAMPLE_FIELD.EXIT, b.exitPrice],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                step="any"
                name={key}
                required
                defaultValue={sample?.[key]}
                onChange={({ currentTarget }) => {
                  const value = currentTarget.valueAsNumber;
                  setPrices((current) => ({ ...current, [key]: value }));
                }}
              />
            </label>
          ))}
        </div>
        <output
          className="trade-financial-preview wide"
          aria-describedby={resultHint}
        >
          <span>
            {b.priceResult}{" "}
            <strong className={numericTone(grossR)}>
              {Number.isFinite(grossR)
                ? format.money.format(grossR) + " R"
                : EMPTY_VALUE}
            </strong>
          </span>
          {showNet && (
            <span>
              {b.netResult}{" "}
              <strong className={numericTone(netR)}>
                {format.money.format(netR)} R
              </strong>
            </span>
          )}
          <small id={resultHint}>{b.priceResultHint}</small>
        </output>
        <details className="trade-tags wide" open={(sample?.costsR ?? 0) > 0}>
          <summary>{b.optionalCosts}</summary>
          <div className="trade-tag-fields">
            <label>
              {b.costsR}
              <input
                type="number"
                step="any"
                min={0}
                name={BACKTEST_SAMPLE_FIELD.COSTS_R}
                placeholder="0"
                defaultValue={sample?.costsR || undefined}
                aria-describedby={costsHint}
                onChange={({ currentTarget }) => {
                  const costsR = currentTarget.value
                    ? currentTarget.valueAsNumber
                    : 0;
                  setPrices((current) => ({ ...current, costsR }));
                }}
              />
            </label>
            <p className="analytics-hint" id={costsHint}>
              {b.costsHint}
            </p>
          </div>
        </details>
        <label>
          {t.timeframe}
          <input
            name="timeframe"
            maxLength={24}
            defaultValue={sample?.timeframe}
          />
        </label>
        <label className="wide">
          {t.notes}
          <textarea
            name="notes"
            rows={3}
            maxLength={4000}
            defaultValue={sample?.notes}
          />
        </label>
        <div className="wide">
          <ScreenshotField
            value={shots}
            onChange={setShots}
            disabled={saving}
          />
        </div>
        {error && (
          <p className="wide error" role="alert">
            {error === SCREENSHOT_ERROR.UPLOAD_LIMIT
              ? screenshotMessages.uploadLimit
              : b[error]}
          </p>
        )}
        <div className="wide record-form-actions">
          <button type="button" className="secondary" onClick={() => finish()}>
            {t.cancel}
          </button>
          <button type="submit">{saving ? t.saving : b.saveSample}</button>
        </div>
      </fieldset>
    </form>
  );
}
