import { netCents } from "../trades/trade.ts";
import type { Position, Trade } from "../trades/types.ts";
import { PERIOD, TRADE_REVIEW_BLOCK_SIZE, WEEK_LENGTH } from "./constants.ts";
import {
  calendarDate,
  localDay,
  periodBounds,
  shiftDay,
  weekIndex,
} from "./period.ts";
import type { CalendarDay, ReviewPeriod, TradeReviewBlock } from "./types.ts";

export function newestTrades(trades: readonly Trade[]) {
  return trades.toSorted(
    (a, b) =>
      Date.parse(b.closedAt) - Date.parse(a.closedAt) ||
      Date.parse(b.openedAt) - Date.parse(a.openedAt) ||
      a.id.localeCompare(b.id),
  );
}

export function reviewTrades(
  trades: readonly Trade[],
  kind: ReviewPeriod,
  day: string,
  dayAt = localDay,
) {
  const { start, through } = periodBounds(kind, day);
  return trades.filter((trade) => {
    const eventDay = dayAt(
      kind === PERIOD.WEEK ? trade.openedAt : trade.closedAt,
    );
    return eventDay >= start && eventDay <= through;
  });
}

export function assessmentCandidates(
  trades: readonly Trade[],
  positions: readonly Position[],
  kind: ReviewPeriod,
  day: string,
  dayAt = localDay,
) {
  if (kind !== PERIOD.DAY && kind !== PERIOD.WEEK)
    return reviewTrades(trades, kind, day, dayAt);
  const { start, through } = periodBounds(kind, day);
  return [
    ...trades.filter(
      ({ openedAt, closedAt }) =>
        dayAt(openedAt) <= through && dayAt(closedAt) >= start,
    ),
    ...positions.filter(({ openedAt }) => dayAt(openedAt) <= through),
  ];
}

export function tradeReviewBlocks(
  trades: readonly Trade[],
): TradeReviewBlock[] {
  // The journal prepends new entries. Keep recording order when closing times tie.
  const ordered = trades
    .toReversed()
    .sort((a, b) => Date.parse(a.closedAt) - Date.parse(b.closedAt));
  return Array.from(
    { length: Math.ceil(ordered.length / TRADE_REVIEW_BLOCK_SIZE) },
    (_, index) => {
      const start = index * TRADE_REVIEW_BLOCK_SIZE;
      const through = start + TRADE_REVIEW_BLOCK_SIZE;
      return {
        number: index + 1,
        first: start + 1,
        through,
        trades: ordered.slice(start, through),
      };
    },
  );
}

export function calendarMonth(
  trades: readonly Trade[],
  month: string,
  dayAt = localDay,
  positions: readonly Position[] = [],
) {
  const { start, through } = periodBounds(PERIOD.MONTH, month + "-01");
  const days = new Map<string, CalendarDay>();
  function activity(iso: string) {
    const day = dayAt(iso);
    if (day < start || day > through) return undefined;
    const aggregate = days.get(day) ?? {
      trades: [],
      positions: [],
      net: 0,
      wins: 0,
    };
    days.set(day, aggregate);
    return aggregate;
  }
  for (const trade of trades) {
    const aggregate = activity(trade.closedAt);
    if (!aggregate) continue;
    const net = netCents(trade);
    aggregate.trades.push(trade);
    aggregate.net += net;
    aggregate.wins += Number(net > 0);
  }
  for (const position of positions)
    activity(position.openedAt)?.positions.push(position);

  const first = shiftDay(start, -weekIndex(calendarDate(start)));
  const weekCount = Math.ceil(
    (weekIndex(calendarDate(start)) + calendarDate(through).getUTCDate()) /
      WEEK_LENGTH,
  );
  const weeks = Array.from({ length: weekCount }, (_, week) => {
    const dates = Array.from({ length: WEEK_LENGTH }, (_, weekday) =>
      shiftDay(first, week * WEEK_LENGTH + weekday),
    );
    const active = dates.flatMap((date) => {
      const day = days.get(date);
      return day ? [day] : [];
    });
    return {
      dates,
      net: active.reduce((sum, { net }) => sum + net, 0),
      active: active.length,
      closedDays: active.filter(({ trades }) => trades.length > 0).length,
    };
  });
  return {
    days,
    weeks,
    net: weeks.reduce((sum, week) => sum + week.net, 0),
    active: days.size,
  };
}
