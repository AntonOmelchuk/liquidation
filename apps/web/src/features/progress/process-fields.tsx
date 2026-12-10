import {
  MARKET_CONDITION,
  RISK_ADHERENCE,
  SETUP_RATINGS,
} from "@liquidation/domain/progress/constants";
import { conditionAtEntry } from "@liquidation/domain/progress/entry";
import type { MarketCondition } from "@liquidation/domain/progress/types";
import type { TradeLinks } from "@liquidation/domain/trades/types";
import { useState } from "react";
import { useLocale } from "../../shared/messages.ts";
import { SelectField } from "../../shared/ui/select-field.tsx";
import { useJournal } from "../journal/data/store.ts";
import { formText } from "../workspace/form.ts";
import { useProgressMessages } from "./messages.ts";

export function readProcessFields(data: FormData) {
  const rating = formText(data, "setupRating");
  return {
    marketCondition: formText(data, "marketCondition") || undefined,
    setupRating: rating ? Number(rating) : undefined,
    riskAdherence: formText(data, "riskAdherence") || undefined,
  };
}

export function MarketConditionField({
  forSession,
  value,
  initial,
  onChange,
}: {
  forSession?: boolean;
  value?: string;
  initial?: MarketCondition;
  onChange?: (value: string) => void;
}) {
  const m = useProgressMessages();
  const { t } = useLocale();
  return (
    <SelectField
      label={forSession ? m.sessionCondition : m.marketCondition}
      name="marketCondition"
      defaultValue={value === undefined ? (initial ?? "") : undefined}
      value={value}
      onChange={onChange && ((event) => onChange(event.currentTarget.value))}
    >
      <option value="">{t.unspecified}</option>
      {Object.values(MARKET_CONDITION).map((condition) => (
        <option key={condition} value={condition}>
          {m[condition]}
        </option>
      ))}
    </SelectField>
  );
}

export function TradeProcessFields({
  initial,
  symbol,
  entryAt,
  suggestCondition,
  review,
}: {
  initial?: TradeLinks;
  symbol: string;
  entryAt: string;
  suggestCondition?: boolean;
  review?: boolean;
}) {
  const m = useProgressMessages();
  const { t } = useLocale();
  const analyses = useJournal((state) => state.workspace.sessionAnalyses);
  const [manual, setManual] = useState<string | undefined>(
    initial?.marketCondition,
  );
  const suggested =
    suggestCondition && manual === undefined
      ? conditionAtEntry(analyses, symbol, entryAt)?.marketCondition
      : undefined;

  return (
    <>
      <div>
        <MarketConditionField
          value={manual ?? suggested ?? ""}
          onChange={setManual}
        />
        {suggested && <small>{m.fromSession}</small>}
      </div>
      {review ? (
        <>
          <div>
            <SelectField
              label={m.setupRating}
              name="setupRating"
              defaultValue={initial?.setupRating ?? ""}
            >
              <option value="">{t.unspecified}</option>
              {SETUP_RATINGS.map((rating) => (
                <option value={rating} key={rating}>
                  {rating} / 5
                </option>
              ))}
            </SelectField>
            <small>{m.ratingHelp}</small>
          </div>
          <SelectField
            label={m.riskAdherence}
            name="riskAdherence"
            defaultValue={initial?.riskAdherence ?? ""}
          >
            <option value="">{t.unspecified}</option>
            {Object.values(RISK_ADHERENCE).map((adherence) => (
              <option value={adherence} key={adherence}>
                {m[adherence]}
              </option>
            ))}
          </SelectField>
        </>
      ) : (
        <>
          <input
            type="hidden"
            name="setupRating"
            value={initial?.setupRating ?? ""}
          />
          <input
            type="hidden"
            name="riskAdherence"
            value={initial?.riskAdherence ?? ""}
          />
        </>
      )}
    </>
  );
}
