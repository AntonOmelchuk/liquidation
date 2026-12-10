import {
  RATE_BASIS,
  SESSION_LABEL_LIMIT,
  SESSION_PHASES,
  sessionSpreadBps,
} from "@liquidation/domain/workspace/session-analysis";
import { useState } from "react";
import { EMPTY_VALUE } from "../../shared/constants.ts";
import {
  isoToLocalDateTime,
  localDateTimeToIso,
  numericTone,
} from "../../shared/format.ts";
import { useLocale } from "../../shared/messages.ts";
import { InfoTip } from "../../shared/ui/info-tip.tsx";
import { Panel } from "../../shared/ui/layout.tsx";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { useMarketMessages } from "../market/messages.ts";
import { formText } from "../workspace/form.ts";
import { useSessionAnalysisMessages } from "./messages.ts";
import type { RateComparison } from "./types.ts";

export function readSessionRates(form: FormData, original?: RateComparison) {
  function readObservation(phase: (typeof SESSION_PHASES)[number]) {
    const base = formText(form, phase + "-base");
    const quote = formText(form, phase + "-quote");
    if (!base && !quote) return undefined;
    return {
      base: base ? Number(base) : undefined,
      quote: quote ? Number(quote) : undefined,
      observedAt: localDateTimeToIso(
        form.get(phase + "-time"),
        original?.[phase]?.observedAt,
      ),
      source: formText(form, phase + "-source"),
    };
  }
  return {
    basis: formText(form, "basis"),
    horizon: formText(form, "horizon"),
    before: readObservation("before"),
    after: readObservation("after"),
  };
}

const currencies = ["base", "quote"] as const;

export function RateComparisonFields({
  symbol,
  values,
}: {
  symbol: string;
  values?: RateComparison;
}) {
  const m = useSessionAnalysisMessages();
  const market = useMarketMessages();
  const { format } = useLocale();
  const [basis, setBasis] = useState(values?.basis ?? RATE_BASIS.POLICY);
  const [readings, setReadings] = useState(() => ({
    before: {
      base: values?.before?.base.toString() ?? "",
      quote: values?.before?.quote.toString() ?? "",
    },
    after: {
      base: values?.after?.base.toString() ?? "",
      quote: values?.after?.quote.toString() ?? "",
    },
  }));
  const codes = { base: symbol.slice(0, 3), quote: symbol.slice(3) };
  const hasReading = SESSION_PHASES.some(
    (phase) => readings[phase].base || readings[phase].quote,
  );
  const spreads = SESSION_PHASES.map((phase) => {
    const { base, quote } = readings[phase];
    return base && quote
      ? sessionSpreadBps({ base: Number(base), quote: Number(quote) })
      : undefined;
  });
  const [before, after] = spreads;
  const delta =
    before === undefined || after === undefined ? undefined : after - before;
  const bps = (value?: number) =>
    value === undefined
      ? EMPTY_VALUE
      : (value > 0 ? "+" : "") +
        format.money.format(value) +
        " " +
        market.macroBps;

  return (
    <Panel
      title={m.rates}
      detail={<InfoTip label={m.rates} text={m.rateHelp} />}
    >
      <div className="session-fields">
        <SelectField
          name="basis"
          label={m.basis}
          value={basis}
          onChange={(event) =>
            setBasis(event.currentTarget.value as RateComparison["basis"])
          }
        >
          {Object.values(RATE_BASIS).map((option) => (
            <option key={option} value={option}>
              {m[option]}
            </option>
          ))}
        </SelectField>
        <label>
          {m.horizon}
          <input
            name="horizon"
            maxLength={SESSION_LABEL_LIMIT}
            defaultValue={values?.horizon}
            placeholder={m.horizonExample}
            required={hasReading && basis !== RATE_BASIS.POLICY}
          />
        </label>
      </div>
      <div className="session-columns session-rate-entries">
        {SESSION_PHASES.map((phase, index) => {
          const original = values?.[phase];
          const required = Boolean(
            readings[phase].base || readings[phase].quote,
          );
          const value = spreads[index];
          return (
            <fieldset
              className="session-rate-entry"
              data-phase={phase}
              key={phase}
            >
              <legend>{m[phase]}</legend>
              <div className="session-fields">
                {currencies.map((side) => (
                  <label key={side}>
                    {codes[side]} (%)
                    <input
                      name={phase + "-" + side}
                      type="number"
                      step="any"
                      required={required}
                      value={readings[phase][side]}
                      onChange={(event) => {
                        const value = event.currentTarget.value;
                        setReadings((current) => ({
                          ...current,
                          [phase]: { ...current[phase], [side]: value },
                        }));
                      }}
                    />
                  </label>
                ))}
                <label>
                  {m.observationTime}
                  <input
                    name={phase + "-time"}
                    type="datetime-local"
                    required={required}
                    defaultValue={
                      original && isoToLocalDateTime(original.observedAt)
                    }
                  />
                </label>
                <label>
                  {m.source}
                  <input
                    name={phase + "-source"}
                    maxLength={SESSION_LABEL_LIMIT}
                    required={required}
                    defaultValue={original?.source}
                  />
                </label>
              </div>
              <div className="session-rate-result">
                <span>
                  {codes.base} − {codes.quote}
                </span>
                <strong
                  className={
                    value === undefined ? undefined : numericTone(value)
                  }
                >
                  {bps(value)}
                </strong>
              </div>
            </fieldset>
          );
        })}
      </div>
      <div className="session-rate-result session-rate-change">
        <span>{m.rateChange}</span>
        <strong
          className={delta === undefined ? undefined : numericTone(delta)}
        >
          {bps(delta)}
        </strong>
      </div>
    </Panel>
  );
}
