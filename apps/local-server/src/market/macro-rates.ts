import { shiftDay } from "@liquidation/domain/workspace/period";
import { z } from "zod";
import {
  BUNDESBANK_TWO_YEAR_URL,
  ECB_DEPOSIT_RATE_URL,
  FRED_CSV_URL,
  FRED_RATE_SERIES,
  MACRO_LOOKBACK_DAYS,
  TREASURY_CSV_BASE,
} from "./constants.ts";
import { fetchMacroSource } from "./macro-source.ts";

const isoDate = z.iso.date();
const decimal = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/u;
const commaOutsideQuotes = /,(?=(?:[^"]*"[^"]*")*[^"]*$)/u;
const FULFILLED = "fulfilled";

function csvRows(text: string) {
  return text
    .trim()
    .split(/\r?\n/u)
    .map((line) =>
      line
        .split(commaOutsideQuotes)
        .map((cell) =>
          cell.trim().replace(/^"|"$/gu, "").replaceAll('""', '"'),
        ),
    );
}

function dateRange(timestamp: number) {
  const through = new Date(timestamp).toISOString().slice(0, 10);
  return { from: shiftDay(through, -MACRO_LOOKBACK_DAYS), through };
}

function treasuryDay(value: string) {
  const [month, day, year] = value.split("/");
  return month && day && year
    ? year + "-" + month.padStart(2, "0") + "-" + day.padStart(2, "0")
    : "";
}

function dailySeries(
  [header, ...rows]: string[][],
  dateField: string,
  valueField: string,
  through: string,
  formatDay?: (value: string) => string,
) {
  const days = header.indexOf(dateField);
  const values = header.indexOf(valueField);
  const readings = new Map<string, number>();
  for (const row of rows) {
    const label = row[days] ?? "";
    const day = formatDay ? formatDay(label) : label;
    const raw = row[values] ?? "";
    if (!isoDate.safeParse(day).success || day > through || !decimal.test(raw))
      continue;
    const value = Number(raw);
    if (Number.isFinite(value)) readings.set(day, value);
  }
  return readings;
}

async function loadCsv(
  request: typeof fetch,
  url: string,
  query: Record<string, string>,
) {
  const endpoint = new URL(url);
  endpoint.search = new URLSearchParams(query).toString();
  return csvRows(
    await (await fetchMacroSource(request, endpoint, "text/csv")).text(),
  );
}

export async function readTreasuryYields(
  request: typeof fetch,
  timestamp: number,
) {
  const { from, through } = dateRange(timestamp);
  const years = new Set([from.slice(0, 4), through.slice(0, 4)]);
  const results = await Promise.allSettled(
    [...years].map((year) =>
      loadCsv(request, TREASURY_CSV_BASE + year + "/all", {
        type: "daily_treasury_yield_curve",
        field_tdr_date_value: year,
        _format: "csv",
      }),
    ),
  );
  const us2y = new Map<string, number>();
  const us10y = new Map<string, number>();
  for (const result of results) {
    if (result.status !== FULFILLED) continue;
    for (const [series, label] of [
      [us2y, "2 Yr"],
      [us10y, "10 Yr"],
    ] as const) {
      for (const [day, value] of dailySeries(
        result.value,
        "Date",
        label,
        through,
        treasuryDay,
      )) {
        if (day >= from) series.set(day, value);
      }
    }
  }
  if (!us2y.size && !us10y.size)
    throw new Error("Treasury yields unavailable.");
  return { us2y, us10y };
}

export async function readFedRate(request: typeof fetch, timestamp: number) {
  const [lower, upper] = await Promise.all(
    [FRED_RATE_SERIES.LOWER, FRED_RATE_SERIES.UPPER].map((id) =>
      readFredSeries(request, timestamp, id),
    ),
  );
  const day = [...lower.keys()]
    .filter((date) => upper.has(date))
    .sort()
    .at(-1);
  const low = day ? lower.get(day) : undefined;
  const high = day ? upper.get(day) : undefined;
  if (
    day === undefined ||
    low === undefined ||
    high === undefined ||
    low > high
  )
    throw new Error("Federal funds target range unavailable.");
  return { day, lower: low, upper: high };
}

async function readFredSeries(
  request: typeof fetch,
  timestamp: number,
  id: string,
) {
  const { from, through } = dateRange(timestamp);
  const rows = await loadCsv(request, FRED_CSV_URL, {
    id,
    cosd: from,
    coed: through,
  });
  const dateField = rows[0].includes("observation_date")
    ? "observation_date"
    : "DATE";
  return dailySeries(rows, dateField, id, through);
}

export async function readGermanyYield(
  request: typeof fetch,
  timestamp: number,
) {
  const { from, through } = dateRange(timestamp);
  const rows = await loadCsv(request, BUNDESBANK_TWO_YEAR_URL, {
    format: "sdmx_csv",
    lang: "en",
    startPeriod: from,
    endPeriod: through,
  });
  const series = dailySeries(rows, "TIME_PERIOD", "OBS_VALUE", through);
  if (!series.size) throw new Error("Bundesbank yields unavailable.");
  return series;
}

export async function readEcbRate(request: typeof fetch, timestamp: number) {
  const { through } = dateRange(timestamp);
  const readings = await loadCsv(request, ECB_DEPOSIT_RATE_URL, {
    endPeriod: through,
    lastNObservations: "1",
    detail: "dataonly",
    format: "csvdata",
  })
    .then((rows) => {
      const series = dailySeries(rows, "TIME_PERIOD", "OBS_VALUE", through);
      if (!series.size) throw new Error("ECB data unavailable.");
      return series;
    })
    .catch(() =>
      readFredSeries(request, timestamp, FRED_RATE_SERIES.ECB_DEPOSIT),
    );
  const latest = [...readings].sort(([a], [b]) => a.localeCompare(b)).at(-1);
  if (!latest) throw new Error("ECB deposit rate unavailable.");
  const [day, value] = latest;
  return { day, value };
}
