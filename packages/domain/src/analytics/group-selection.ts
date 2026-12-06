import type { GroupRecords } from "./types.ts";

export function selectedGroupTrades<Record extends { id: string }>(
  groups: readonly GroupRecords<Record>[],
  keys: ReadonlySet<string>,
) {
  return [
    ...new Map(
      groups
        .filter(({ key }) => keys.has(key))
        .flatMap(({ records }) =>
          records.map((trade) => [trade.id, trade] as const),
        ),
    ).values(),
  ];
}
