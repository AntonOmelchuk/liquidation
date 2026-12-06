import { useState } from "react";
import { SORT_DIRECTION } from "../../../shared/analytics/constants.ts";
import { nextSort, sortRows } from "../../../shared/analytics/sort.ts";
import { SortableHeader } from "../../../shared/analytics/sortable-header.tsx";
import type { SortState } from "../../../shared/analytics/types.ts";
import { EMPTY_VALUE, LOCALES } from "../../../shared/constants.ts";
import { numericTone } from "../../../shared/format.ts";
import { useLocale } from "../../../shared/messages.ts";
import { RecordTable } from "../../../shared/ui/record-table.tsx";
import { TRADE_COLUMN } from "../../statistics/constants.ts";
import {
  GroupCheckbox,
  GroupCheckboxHeader,
  useResultGroupSelection,
} from "../../statistics/group-selection.tsx";
import { useStatisticsMessages } from "../../statistics/messages.ts";
import { MISSED_R_LABEL } from "./constants.ts";
import { usePlanningMessages } from "./messages.ts";
import type { MissedGroupRow, MissedGroupTableProps } from "./types.ts";

const RECORDED = "recorded";
const compactColumns = [
  RECORDED,
  TRADE_COLUMN.COUNT,
  TRADE_COLUMN.WIN_RATE,
  TRADE_COLUMN.NET,
  TRADE_COLUMN.TOTAL_R,
] as const;
const fullColumns = [
  ...compactColumns,
  TRADE_COLUMN.PROFIT_FACTOR,
  TRADE_COLUMN.PAYOFF,
  TRADE_COLUMN.EXPECTANCY,
] as const;
const amountColumns = new Set<string>([
  TRADE_COLUMN.NET,
  TRADE_COLUMN.TOTAL_R,
  TRADE_COLUMN.EXPECTANCY,
]);

export function MissedGroupTable({
  title,
  rows,
  measure,
  labelFor,
  resultLabel,
  selected,
  onSelect,
  compact,
  totals,
}: MissedGroupTableProps) {
  const { t, format, language } = useLocale();
  const m = usePlanningMessages();
  const s = useStatisticsMessages();
  const selection = useResultGroupSelection(rows, measure);
  const columns = (compact ? compactColumns : fullColumns).filter(
    (column) =>
      column !== TRADE_COLUMN.TOTAL_R || resultLabel !== MISSED_R_LABEL,
  );
  const [sort, setSort] = useState<
    SortState<typeof TRADE_COLUMN.GROUP | (typeof fullColumns)[number]>
  >({
    column: RECORDED,
    direction: SORT_DIRECTION.DESCENDING,
  });
  const labels = {
    [RECORDED]: m.missedCount,
    [TRADE_COLUMN.COUNT]: m.beAssessed,
    [TRADE_COLUMN.WIN_RATE]: compact ? s.winRateShort : m.estimatedWinRate,
    [TRADE_COLUMN.NET]: resultLabel,
    [TRADE_COLUMN.TOTAL_R]: MISSED_R_LABEL,
    [TRADE_COLUMN.PROFIT_FACTOR]: t.profitFactor,
    [TRADE_COLUMN.PAYOFF]: s.avgRR,
    [TRADE_COLUMN.EXPECTANCY]: s.expectancy,
  };
  const amount = (
    row: MissedGroupRow,
    column: (typeof fullColumns)[number],
  ) => {
    if (column === RECORDED) return row.records.length;
    if (column === TRADE_COLUMN.NET && !row.metrics.countWithValue) return null;
    return row.metrics[column];
  };
  const ordered = sortRows(
    rows,
    (row) =>
      sort.column === TRADE_COLUMN.GROUP
        ? labelFor(row.key)
        : amount(row, sort.column),
    sort.direction,
    new Intl.Collator(LOCALES[language], { numeric: true }).compare,
  );
  function cells(row: MissedGroupRow) {
    return columns.map((column) => {
      const value = amount(row, column);
      const formatter =
        column === RECORDED || column === TRADE_COLUMN.COUNT
          ? format.integer
          : column === TRADE_COLUMN.WIN_RATE
            ? format.percentage
            : format.money;
      return (
        <td
          key={column}
          className={
            value !== null && amountColumns.has(column)
              ? numericTone(value)
              : undefined
          }
        >
          {value === null ? EMPTY_VALUE : formatter.format(value)}
        </td>
      );
    });
  }

  if (!rows.length) return <p className="statistics-empty">{t.noMatches}</p>;
  return (
    <RecordTable label={title}>
      <thead>
        <tr>
          <GroupCheckboxHeader selection={selection} />
          <SortableHeader
            label={title}
            direction={
              sort.column === TRADE_COLUMN.GROUP ? sort.direction : undefined
            }
            onSort={() =>
              setSort((previous) =>
                nextSort(
                  previous,
                  TRADE_COLUMN.GROUP,
                  SORT_DIRECTION.ASCENDING,
                ),
              )
            }
          />
          {columns.map((column) => (
            <SortableHeader
              key={column}
              label={labels[column]}
              direction={sort.column === column ? sort.direction : undefined}
              onSort={() => setSort((previous) => nextSort(previous, column))}
            />
          ))}
        </tr>
      </thead>
      <tbody>
        {ordered.map((row) => (
          <tr key={row.key} data-active={row.key === selected || undefined}>
            <GroupCheckbox
              selection={selection}
              groupKey={row.key}
              label={labelFor(row.key)}
            />
            <th scope="row">
              <button
                type="button"
                className="statistics-group-link"
                title={s.inspect}
                aria-pressed={row.key === selected}
                onClick={() => onSelect(row.key === selected ? null : row.key)}
              >
                {labelFor(row.key)}
              </button>
            </th>
            {cells(row)}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td />
          <th scope="row">{s.totals}</th>
          {cells(totals)}
        </tr>
        {selection.keys.size > 0 && (
          <tr className="selected-subtotal" aria-live="polite">
            <td />
            <th scope="row">
              {s.chosenTotal} · {selection.keys.size}
            </th>
            {cells({
              key: "",
              records: selection.records,
              metrics: selection.metrics,
            })}
          </tr>
        )}
      </tfoot>
    </RecordTable>
  );
}
