import { netCents, realizedR } from "@liquidation/domain/trades/trade";
import { EMPTY_VALUE } from "../../../shared/constants.ts";
import { numericTone } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { TradeSideBadge } from "../../../shared/ui/direction-badge.tsx";
import { InstrumentIcons } from "../../../shared/ui/instrument-picker.tsx";
import { PositionNewsBadge } from "../../market/position-news-badge.tsx";
import { DateText } from "../../../shared/ui/date-text.tsx";
import { RecordRow } from "../../../shared/ui/record-row.tsx";
import { TradeOutcomeBadge, tradeResult } from "./trade-outcome-badge.tsx";
import { useTradeRecordMessages } from "./messages.ts";
import { PositionQuoteCell } from "./position-quote-cell.tsx";
import type { TradeRecordRowsProps } from "./types.ts";

export function TradeRecordRows({
  records,
  onInspect,
  showFinancialResult,
}: TradeRecordRowsProps) {
  const { format } = useLocale();
  const m = useTradeRecordMessages();
  return records.map((record) => {
    const closed = "closedAt" in record;
    const trade = closed ? record : undefined;
    const net = trade ? netCents(trade) / 100 : null;
    const r = trade ? realizedR(trade) : null;
    const at = trade?.closedAt ?? record.openedAt;
    const fullDate = format.date.format(Date.parse(at));
    const outcome = tradeResult(net, record.breakeven);
    return (
      <RecordRow
        className="trade-ledger-row"
        key={record.id}
        data-record-id={record.id}
        openRecord={() => onInspect(record.id)}
      >
        <td>
          <DateText value={at} />
        </td>
        <td title={record.account} className="trade-ledger-clip">
          {record.account || EMPTY_VALUE}
        </td>
        <th scope="row">
          <div className="trade-ledger-identity">
            <button
              type="button"
              className="trade-ledger-symbol"
              aria-label={m.view + " · " + record.symbol + " · " + fullDate}
              onClick={() => onInspect(record.id)}
            >
              <InstrumentIcons symbol={record.symbol} />
              {record.symbol}
            </button>
            {!trade && <PositionNewsBadge symbol={record.symbol} />}
          </div>
        </th>
        <td>
          <TradeSideBadge side={record.direction} />
        </td>
        <td title={record.style} className="trade-ledger-clip">
          {record.style || EMPTY_VALUE}
        </td>
        <td>{record.timeframe?.toUpperCase() || EMPTY_VALUE}</td>
        <td className="trade-number">
          {record.riskSizing
            ? format.riskPercent.format(record.riskSizing.percent / 100)
            : record.risk === null
              ? EMPTY_VALUE
              : format.money.format(record.risk)}
        </td>
        <td>
          <TradeOutcomeBadge outcome={outcome} />
        </td>
        {showFinancialResult ? (
          <>
            <td className={"trade-number " + (numericTone(net ?? 0) ?? "")}>
              {net === null ? EMPTY_VALUE : format.money.format(net)}
            </td>
            <td className={"trade-number " + (numericTone(r ?? 0) ?? "")}>
              {r === null ? EMPTY_VALUE : format.money.format(r)}
            </td>
          </>
        ) : (
          <PositionQuoteCell position={closed ? undefined : record} />
        )}
      </RecordRow>
    );
  });
}
