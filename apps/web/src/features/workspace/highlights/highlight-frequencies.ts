import type { HighlightRecord } from "./types.ts";

export function highlightSymbol({
  trade,
  entry,
}: Pick<HighlightRecord, "trade" | "entry">) {
  return trade?.symbol ?? entry.example?.symbol;
}

function frequencies<Value extends string>(
  values: readonly (Value | undefined)[],
) {
  const groups = Map.groupBy(values, (value) => value?.toLowerCase());
  return [...groups.values()]
    .map((group) => ({ value: group[0], count: group.length }))
    .sort(
      (a, b) =>
        Number(a.value === undefined) - Number(b.value === undefined) ||
        b.count - a.count ||
        (a.value ?? "").localeCompare(b.value ?? ""),
    );
}

export function highlightFrequencies(
  rows: readonly HighlightRecord[],
  ratio: Intl.NumberFormat,
) {
  return {
    symbols: frequencies(rows.map(highlightSymbol)),
    markets: frequencies(rows.map(({ details }) => details.market)),
    timeframes: frequencies(
      rows.map(({ details }) => details.timeframe?.toUpperCase()),
    ),
    directions: frequencies(rows.map(({ details }) => details.direction)),
    styles: frequencies(rows.map(({ details }) => details.style)),
    models: frequencies(rows.map(({ details }) => details.model)),
    playbooks: frequencies(rows.map(({ details }) => details.playbook?.id)),
    types: frequencies(rows.map(({ details }) => details.type)),
    ratios: frequencies(
      rows.map(({ details }) =>
        details.rr === undefined ? undefined : ratio.format(details.rr),
      ),
    ),
  };
}
