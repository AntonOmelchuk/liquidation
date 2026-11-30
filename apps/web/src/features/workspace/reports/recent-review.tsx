import { tradeReviewBlocks } from "@liquidation/domain/workspace/analytics";
import { TRADE_REVIEW_BLOCK_SIZE } from "@liquidation/domain/workspace/constants";
import type { Trade } from "@liquidation/domain/trades/types";
import type { TradeReviewBlock } from "@liquidation/domain/workspace/types";
import { useMemo, useState } from "react";
import { useLocale } from "../../../shared/messages.ts";
import { Panel } from "../../../shared/ui/layout.tsx";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { TradeTable } from "../../journal/records/trade-table.tsx";
import { useWorkspaceMessages } from "../messages.ts";
import { ComparisonTable } from "./comparison-table.tsx";
import { MistakeSummary } from "./mistake-summary.tsx";

export function RecentReview({ trades }: { trades: readonly Trade[] }) {
  const { t, format } = useLocale();
  const m = useWorkspaceMessages();
  const blocks = useMemo(() => tradeReviewBlocks(trades), [trades]);
  const [selected, setSelected] = useState<number>();
  const current =
    blocks.find((block) => block.number === selected) ?? blocks.at(-1);
  if (!current)
    return (
      <Panel title={m.recent}>
        <p>{t.noTrades}</p>
      </Panel>
    );

  const previous = blocks[current.number - 2];
  const full = current.trades.length === TRADE_REVIEW_BLOCK_SIZE;
  const count = `${format.integer.format(current.trades.length)}/${format.integer.format(TRADE_REVIEW_BLOCK_SIZE)}`;
  const label = ({ number, first, through }: TradeReviewBlock) =>
    m.tradeBlock(
      format.integer.format(number),
      format.integer.format(first),
      format.integer.format(through),
    );
  const currentLabel = label(current);
  const previousLabel = previous ? label(previous) : undefined;
  return (
    <div className="layout">
      <Panel
        title={m.recent}
        detail={
          <span>
            {t.count} · {count}
          </span>
        }
      >
        <div className="recent-review-controls">
          <SelectField
            label={m.selectTradeBlock}
            value={current.number}
            onChange={(event) => setSelected(Number(event.currentTarget.value))}
          >
            {blocks.toReversed().map((block) => (
              <option key={block.number} value={block.number}>
                {label(block)}
              </option>
            ))}
          </SelectField>
          <p className="subdued">{m.recentHint}</p>
        </div>
        {(!full || !previous) && (
          <p className="subdued" role="status">
            {previous && !full ? m.partialBlock : m.firstBlock}
          </p>
        )}
        <ComparisonTable
          current={current.trades}
          previous={previous?.trades ?? []}
          currentLabel={currentLabel}
          previousLabel={previousLabel}
          showChange={
            full && previous?.trades.length === TRADE_REVIEW_BLOCK_SIZE
          }
        />
      </Panel>
      <MistakeSummary trades={current.trades} />
      <Panel title={currentLabel}>
        <TradeTable trades={current.trades} label={currentLabel} />
      </Panel>
      {previous && previousLabel && (
        <Panel title={previousLabel}>
          <TradeTable trades={previous.trades} label={previousLabel} />
        </Panel>
      )}
    </div>
  );
}
