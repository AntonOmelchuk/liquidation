import { MINUTE_MS } from "@liquidation/domain/market/constants";
import { macroSnapshotSchema } from "@liquidation/domain/market/contracts";
import { expect, test, vi } from "vitest";
import {
  BUNDESBANK_TWO_YEAR_URL,
  ECB_DEPOSIT_RATE_URL,
  FED_ODDS_API_URL,
  FED_ODDS_BASIS,
  FED_ODDS_OUTCOME,
  FED_ODDS_USER_AGENT,
  FED_ODDS_VENUE,
  FRED_CSV_URL,
  FRED_RATE_SERIES,
  MACRO_DAILY_CACHE_MS,
  MACRO_ODDS_CACHE_MS,
  TREASURY_CSV_BASE,
} from "../../../../apps/local-server/src/market/constants.ts";
import { createMacroReader } from "../../../../apps/local-server/src/market/macro-feed.ts";

const start = Date.parse("2026-12-04T08:30:00Z");
const meetingDay = "2026-12-09";
const snapshotDay = "2026-12-04";

function futuresRows(day: string, probabilities: Record<string, number>) {
  return Object.entries(probabilities).map(([outcome, probability]) => ({
    day,
    venue: FED_ODDS_VENUE,
    outcome,
    probability,
  }));
}

function fedFeed() {
  return {
    meeting: { date: meetingDay, decision: null },
    basis: FED_ODDS_BASIS,
    series: [
      ...futuresRows(snapshotDay, {
        [FED_ODDS_OUTCOME.HOLD]: 0.13,
        [FED_ODDS_OUTCOME.HIKE_25]: 0.82,
        [FED_ODDS_OUTCOME.HIKE_50]: 0.05,
      }),
      ...futuresRows("2026-12-03", {
        [FED_ODDS_OUTCOME.HOLD]: 0.14,
        [FED_ODDS_OUTCOME.HIKE_25]: 0.8,
        [FED_ODDS_OUTCOME.HIKE_50]: 0.06,
      }),
      ...futuresRows("2026-12-05", {
        [FED_ODDS_OUTCOME.HIKE_25]: 1,
      }),
      {
        day: snapshotDay,
        venue: "kalshi",
        outcome: FED_ODDS_OUTCOME.HIKE_25,
        probability: 0.99,
      },
    ],
  };
}

function provider(fedOdds: unknown = fedFeed()) {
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
    [FED_ODDS_API_URL, Response.json(fedOdds)],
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
    meetingDay,
    day: snapshotDay,
    hikeProbability: expect.closeTo(0.87),
    hike25Probability: 0.82,
    dailyChange: expect.closeTo(0.01),
    stale: false,
  });
  const [url, options] =
    request.mock.calls.find(([url]) =>
      String(url).startsWith(FED_ODDS_API_URL),
    ) ?? [];
  expect(String(url)).toBe(FED_ODDS_API_URL + "?meeting=" + meetingDay);
  expect(new Headers(options?.headers).get("User-Agent")).toBe(
    FED_ODDS_USER_AGENT,
  );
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

  fails.add(FED_ODDS_API_URL);
  now += MINUTE_MS;
  expect((await read()).fedOdds).toEqual(first.fedOdds);
  expect(request).toHaveBeenCalledTimes(6);

  now = start + MACRO_ODDS_CACHE_MS;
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
  [
    "wrong meeting",
    { ...fedFeed(), meeting: { date: "2027-01-27", decision: null } },
  ],
  [
    "resolved meeting",
    { ...fedFeed(), meeting: { date: meetingDay, decision: "HIKE-25" } },
  ],
  ["wrong basis", { ...fedFeed(), basis: "cumulative" }],
  [
    "missing futures series",
    {
      ...fedFeed(),
      series: fedFeed().series.map((row) => ({ ...row, venue: "kalshi" })),
    },
  ],
])(
  "leaves odds unavailable for a %s without affecting rates",
  async (_, data) => {
    const { request } = provider(data);
    const read = createMacroReader({ request, now: () => start });
    expect(await read()).toMatchObject({
      fedOdds: null,
      fedRate: { lower: 3.75 },
    });
  },
);

test.each([
  ["a complete distribution without a larger hike quote", 0.82, 0.18, 0.82],
  ["an incomplete distribution without a larger hike quote", 0.82, 0.1, null],
  ["a complete distribution with zero chance of a hike", 0, 1, 0],
])(
  "reports separate hike estimates for %s",
  async (_, hike25, hold, expected) => {
    const { request } = provider({
      ...fedFeed(),
      series: futuresRows(snapshotDay, {
        [FED_ODDS_OUTCOME.HOLD]: hold,
        [FED_ODDS_OUTCOME.HIKE_25]: hike25,
      }),
    });
    const read = createMacroReader({ request, now: () => start });
    expect((await read()).fedOdds).toMatchObject({
      hikeProbability: expected,
      hike25Probability: hike25,
      dailyChange: null,
    });
  },
);
