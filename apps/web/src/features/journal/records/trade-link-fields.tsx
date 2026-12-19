import { canLinkPlan } from "@liquidation/domain/plans/plan-lifecycle";
import {
  CHECKLIST_PHASE,
  PLAYBOOK_STATUS,
} from "@liquidation/domain/playbooks/constants";
import {
  rulesForSetup,
  tradePlaybookRules,
} from "@liquidation/domain/playbooks/playbook";
import { useState } from "react";
import type {
  LinkedPlaybookRulesProps,
  TradeLinkFieldsProps,
  TradePlaybookFieldsProps,
} from "./types.ts";

import { isoToLocalDateTime } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import {
  ChecklistFields,
  readChecklist,
} from "../../playbooks/checklist-fields.tsx";
import { usePlaybookMessages } from "../../playbooks/messages.ts";
import { PlaybookFrame } from "../../playbooks/playbook-frame.tsx";
import { PlaybookSelect } from "../../playbooks/playbook-select.tsx";
import {
  useHistoricalPlanOptions,
  useHistoricalPlaybookOptions,
} from "../data/references.ts";
import { useJournal } from "../data/store.ts";
import { useTrashMessages } from "../../trash/messages.ts";
import { readProcessFields } from "../../progress/process-fields.tsx";
import {
  AccountField,
  readAccountLink,
} from "../../accounts/account-field.tsx";
import { TradePriceFields, readTradePrices } from "./trade-price-fields.tsx";
import { PlanField } from "./plan-field.tsx";
import {
  readTradeReview,
  readTradeTags,
  TradeTagFields,
} from "./trade-tag-fields.tsx";

export function readTradeContext(data: FormData) {
  const id = String(data.get("playbookId") ?? "");
  const setupId = String(data.get("setupId") ?? "") || undefined;
  return {
    ...readTradeTags(data),
    timeframe: String(data.get("timeframe") ?? "").trim() || undefined,
    playbook: id ? { id, setupId } : undefined,
  };
}

export function readTradeLinks(data: FormData) {
  const context = readTradeContext(data);
  return {
    ...context,
    ...readTradeReview(data),
    ...readProcessFields(data),
    ...readAccountLink(data),
    prices: readTradePrices(data),
    breakeven: data.has("breakeven") || undefined,
    planId: data.get("planId") || undefined,
    playbook: context.playbook
      ? {
          ...context.playbook,
          entry: readChecklist(data, CHECKLIST_PHASE.ENTRY),
          management: readChecklist(data, CHECKLIST_PHASE.MANAGEMENT),
        }
      : undefined,
  };
}

export function TradeTimeframeField({
  value,
  label,
}: {
  value?: string;
  label?: string;
}) {
  const { t } = useLocale();
  return (
    <label>
      {label ?? t.timeframe}
      <input
        name="timeframe"
        placeholder="M15"
        maxLength={24}
        defaultValue={value}
      />
    </label>
  );
}

function LinkedPlaybookRules({
  book,
  initial,
  review,
}: LinkedPlaybookRulesProps) {
  const b = usePlaybookMessages();
  const [setupId, setSetupId] = useState(
    initial?.setupId ??
      (!initial && book.rules.setups.length === 1
        ? book.rules.setups[0].id
        : ""),
  );
  const sameSetup = Boolean(initial && setupId === (initial.setupId ?? ""));
  const recorded =
    sameSetup && initial ? tradePlaybookRules(book, initial) : undefined;
  const rules = recorded ?? rulesForSetup(book.rules, setupId || undefined);
  const oldSetupId = initial?.setupId;
  const oldSetup =
    oldSetupId && !book.rules.setups.some(({ id }) => id === oldSetupId)
      ? ((initial && tradePlaybookRules(book, initial)?.setupName) ??
        b.onlySetup)
      : undefined;

  return (
    <>
      <SelectField
        label={b.setup}
        name="setupId"
        value={setupId}
        onChange={(event) => setSetupId(event.target.value)}
      >
        <option value="">{b.noSetup}</option>
        {oldSetupId && oldSetup !== undefined && (
          <option value={oldSetupId}>{oldSetup || b.onlySetup}</option>
        )}
        {book.rules.setups.map(({ id, name }) => (
          <option key={id} value={id}>
            {name || b.onlySetup}
          </option>
        ))}
      </SelectField>
      {review && (
        <>
          {!review.historic && (
            <PlaybookFrame book={book} context={review.context} />
          )}
          <ChecklistFields
            phase={CHECKLIST_PHASE.ENTRY}
            key={setupId}
            rules={rules.entry}
            initial={sameSetup ? initial?.entry : undefined}
            recordByDefault={!review.optional && Boolean(setupId)}
            requireRecording={
              !review.optional &&
              (!review.historic ||
                !initial ||
                setupId !== (initial.setupId ?? "") ||
                Boolean(initial.entry))
            }
          />
          {review.closed && (
            <ChecklistFields
              phase={CHECKLIST_PHASE.MANAGEMENT}
              key={setupId + CHECKLIST_PHASE.MANAGEMENT}
              rules={rules.management}
              initial={sameSetup ? initial?.management : undefined}
              recordByDefault
              requireRecording={
                review.closing ||
                !review.historic ||
                !initial ||
                Boolean(initial.management)
              }
            />
          )}
        </>
      )}
    </>
  );
}

export function TradePlaybookFields({
  initial,
  suggestedId,
  review,
}: TradePlaybookFieldsProps) {
  const b = usePlaybookMessages();
  const deleted = useTrashMessages().deleted;
  const playbooks = useHistoricalPlaybookOptions(initial?.id);
  const activeBooks = useJournal((state) => state.playbooks);
  const [bookId, setBookId] = useState<string>();
  const available = playbooks.filter(
    ({ id, status }) =>
      status !== PLAYBOOK_STATUS.RETIRED || id === initial?.id,
  );
  const selected = available.find(
    ({ id }) => id === (bookId ?? initial?.id ?? suggestedId),
  );

  return (
    <>
      <PlaybookSelect
        label={b.link}
        name="playbookId"
        value={selected?.id ?? ""}
        empty={!available.length}
        onChange={(event) => setBookId(event.target.value)}
      >
        <option value="">{b.none}</option>
        {available.map(({ id, title, status }) => (
          <option key={id} value={id}>
            {status === PLAYBOOK_STATUS.RETIRED
              ? `${title} · ${b.retired}`
              : title}
            {!activeBooks.some((book) => book.id === id) && " · " + deleted}
          </option>
        ))}
      </PlaybookSelect>
      {selected && (
        <LinkedPlaybookRules
          key={selected.id}
          book={selected}
          initial={initial?.id === selected.id ? initial : undefined}
          review={review}
        />
      )}
    </>
  );
}

export function TradeLinkFields({
  openedAt,
  initial,
  historic = false,
  closed = false,
  closing = false,
  risk = null,
  editingId,
  showAccount = true,
  showPrices = true,
}: TradeLinkFieldsProps) {
  const plans = useHistoricalPlanOptions(initial?.planId);
  const [planId, setPlanId] = useState(initial?.planId ?? "");
  const entryDay = (
    openedAt || isoToLocalDateTime(new Date().toISOString())
  ).slice(0, 10);
  const planOptions = plans.filter(
    (plan) => plan.id === initial?.planId || canLinkPlan(plan, entryDay),
  );
  const plan = planOptions.find(({ id }) => id === planId);
  return (
    <>
      <TradeTimeframeField value={initial?.timeframe} />
      {showAccount && <AccountField initial={initial} />}
      {showPrices && (
        <TradePriceFields initial={initial} closed={closed || closing} />
      )}
      <TradeTagFields initial={initial} />
      {plans.length > 0 && (
        <PlanField
          options={planOptions}
          value={plan?.id ?? ""}
          onChange={setPlanId}
        />
      )}
      <TradePlaybookFields
        initial={initial?.playbook}
        suggestedId={initial ? undefined : plan?.setup.playbook?.id}
        review={{
          historic,
          closed: closed || closing,
          closing,
          context: { openedAt, risk, editingId },
        }}
      />
    </>
  );
}
