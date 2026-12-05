import { MINUTE_MS } from "@liquidation/domain/market/constants";
import { macroSnapshotSchema } from "@liquidation/domain/market/contracts";
import { expect, test, vi } from "vitest";
import {
  BUNDESBANK_TWO_YEAR_URL,
  ECB_DEPOSIT_RATE_URL,
  FRED_CSV_URL,
  FRED_RATE_SERIES,
  MACRO_DAILY_CACHE_MS,
  POLYMARKET_MARKETS,
  POLYMARKET_SEARCH_URL,
  TREASURY_CSV_BASE,
} from "../../../../apps/local-server/src/market/constants.ts";
import { createMacroReader } from "../../../../apps/local-server/src/market/macro-feed.ts";

const start = Date.parse("2026-12-04T08:30:00Z");
const meetingEnd = "2026-12-09T23:59:00Z";
const eventSlug = "fed-decision-in-december";
const hikeCases = [0.01, 0.02, 0.1, 0.82, 0.05];

function fedEvent(year = "2026") {
  return {
    title: "Fed Decision in December?",
    slug: eventSlug,
    active: true,
    closed: false,
    negRisk: true,
    markets: Object.values(POLYMARKET_MARKETS).map((groupItemTitle, index) => ({
      groupItemTitle,
      question:
        "Will there be a " +
        groupItemTitle +
        " after the December " +
        year +
        " Fed meeting?",
      active: true,
      closed: false,
      endDate: meetingEnd,
      outcomes: JSON.stringify(["No", "Yes"]),
      outcomePrices: JSON.stringify([
        String(1 - hikeCases[index]),
        String(hikeCases[index]),
      ]),
      oneDayPriceChange: index === 3 ? 0.02 : index === 4 ? -0.01 : null,
    })),
  };
}

function provider(event = fedEvent()) {
  const feeds = new Map([
    [
      TREASURY_CSV_BASE + "2026/all",
      new Response(
        [
          'Date,"2 Yr","10 Yr"',
          "12/04/2026,4.90,5.08",
          "12/3/2026,4.86,5.07",
          "12/02/2026,4.86,5.05",
          "12/01/2026,4.83,5.00",
          "11/30/2026,4.80,4.98",
          "11/27/2026,4.75,4.95",
          "11/25/2026,4.70,4.91",
          "11/24/2026,4.65,4.92",
        ].join("\n"),
      ),
    ],
    [
      BUNDESBANK_TWO_YEAR_URL,
      new Response(
        [
          "\ufeffTIME_PERIOD,OBS_VALUE,TITLE",
          '2026-12-03,3.09,"2 years, daily"',
          '2026-12-02,3.14,"2 years, daily"',
          '2026-12-01,3.13,"2 years, daily"',
          '2026-11-30,3.13,"2 years, daily"',
          '2026-11-27,3.08,"2 years, daily"',
          '2026-11-26,3.06,"2 years, daily"',
          '2026-11-25,3.10,"2 years, daily"',
        ].join("\n"),
      ),
    ],
    [
      ECB_DEPOSIT_RATE_URL,
      new Response("TIME_PERIOD,OBS_VALUE\n2026-12-04,2.5"),
    ],
    [POLYMARKET_SEARCH_URL, Response.json({ events: [event] })],
  ]);
  const fails = new Set<string>();
  const request = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    const path = url.origin + url.pathname;
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init?.headers).has("Authorization")).toBe(false);
    if (fails.has(path)) return new Response(null, { status: 503 });
    if (path === FRED_CSV_URL) {
      const id = url.searchParams.get("id");
      if (id === FRED_RATE_SERIES.LOWER)
        return new Response(
          "observation_date,DFEDTARL\n2026-12-03,3.75\n2026-12-04,3.75",
        );
      if (id === FRED_RATE_SERIES.UPPER)
        return new Response(
          "observation_date,DFEDTARU\n2026-12-03,4.00\n2026-12-04,.",
        );
      if (id === FRED_RATE_SERIES.ECB_DEPOSIT)
        return new Response("observation_date,ECBDFR\n2026-12-03,2.5");
    }
    return feeds.get(path)?.clone() ?? new Response(null, { status: 404 });
  });
  return { request, feeds, fails };
}

test("uses common trading dates for the spread, and matches Fed rates by observation date", async () => {
  const { request } = provider();
  const read = createMacroReader({ request, now: () => start });
  const data = macroSnapshotSchema.parse(await read());

  expect(data.us10y).toEqual({
    day: "2026-12-04",
    value: 5.08,
    dailyChangeBps: 1,
    stale: false,
  });
  expect(data.spread2y).toEqual({
    day: "2026-12-03",
    value: 177,
    us: 4.86,
    germany: 3.09,
    dailyChangeBps: 5,
    weeklyChangeBps: 17,
    stale: false,
  });
  expect(data.fedRate).toEqual({
    day: "2026-12-03",
    lower: 3.75,
    upper: 4,
    stale: false,
  });
  expect(data.ecbRate).toEqual({ day: "2026-12-04", value: 2.5, stale: false });
  expect(data.fedOdds).toEqual({
    meetingDay: "2026-12-09",
    observedAt: "2026-12-04T08:30:00.000Z",
    eventSlug,
    hikeProbability: expect.closeTo(0.87),
    hike25Probability: 0.82,
    dailyChange: expect.closeTo(0.01),
    stale: false,
  });
});

test("uses the ECB series from FRED when the ECB endpoint is unavailable", async () => {
  const { request, fails } = provider();
  fails.add(ECB_DEPOSIT_RATE_URL);
  const read = createMacroReader({ request, now: () => start });

  expect((await read()).ecbRate).toEqual({
    day: "2026-12-03",
    value: 2.5,
    stale: false,
  });
});

test("shares refreshes and keeps cached readings independently when a source fails", async () => {
  const { request, fails } = provider();
  let now = start;
  const read = createMacroReader({ request, now: () => now });
  const [first, second] = await Promise.all([read(), read()]);
  expect(first).toEqual(second);
  expect(request).toHaveBeenCalledTimes(6);

  fails.add(POLYMARKET_SEARCH_URL);
  now += MINUTE_MS;
  const retry = await read();
  expect(retry.fedOdds).toEqual({ ...first.fedOdds, stale: true });
  expect(retry.spread2y).toEqual(first.spread2y);
  expect(request).toHaveBeenCalledTimes(7);

  fails.add(BUNDESBANK_TWO_YEAR_URL);
  now += MACRO_DAILY_CACHE_MS;
  expect(await read()).toMatchObject({
    us10y: { stale: false },
    spread2y: { day: "2026-12-03", stale: true },
    fedRate: { stale: false },
  });

  now = Date.parse("2026-12-09T19:00:00Z");
  expect((await read()).fedOdds).toBeNull();
});

test.each([
  ["wrong year", { ...fedEvent("2025") }],
  ["closed event", { ...fedEvent(), closed: true }],
  ["missing outcome", { ...fedEvent(), markets: fedEvent().markets.slice(1) }],
  [
    "wrong meeting",
    {
      ...fedEvent(),
      markets: fedEvent().markets.map((market) => ({
        ...market,
        endDate: "2026-12-16T23:59:00Z",
      })),
    },
  ],
])(
  "leaves odds unavailable for a %s without affecting rates",
  async (_, event) => {
    const { request } = provider(event);
    const read = createMacroReader({ request, now: () => start });
    expect(await read()).toMatchObject({
      fedOdds: null,
      fedRate: { lower: 3.75 },
    });
  },
);

test("returns zero when both hike contracts are priced at zero", async () => {
  const event = fedEvent();
  const markets = event.markets.map((market, index) =>
    index < 3
      ? market
      : {
          ...market,
          outcomePrices: '["1","0"]',
          oneDayPriceChange: null,
        },
  );
  const { request } = provider({ ...event, markets });
  const read = createMacroReader({ request, now: () => start });
  expect((await read()).fedOdds).toMatchObject({
    hikeProbability: 0,
    hike25Probability: 0,
    dailyChange: null,
  });
});
