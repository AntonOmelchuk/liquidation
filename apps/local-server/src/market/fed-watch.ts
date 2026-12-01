import { HTTP_METHOD } from "@liquidation/domain/journal/constants";
import {
  FED_WATCH_STATE,
  MINUTE_MS,
} from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import type { FedWatchSnapshot } from "@liquidation/domain/market/types";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  CME_CLIENT_NAME,
  CME_CLIENT_VERSION,
  CME_FEDWATCH_BASE_URL,
  CME_PROBABILITY_TOLERANCE,
  CME_REFRESH_OFFSET_MS,
  CME_RETRY_MS,
  CME_TOKEN_URL,
  PROVIDER_TIMEOUT_MS,
} from "./constants.ts";
import type {
  FedWatchCache,
  FedWatchOptions,
  FedWatchReader,
} from "./types.ts";

const tokenSchema = z.object({ access_token: z.string().min(1) });
const rateBounds = { lowerRt: z.int(), upperRt: z.int() };
const rangeSchema = z
  .object({
    ...rateBounds,
    probability: z.number().min(0).max(1).nullish(),
  })
  .refine(({ lowerRt, upperRt }) => lowerRt <= upperRt);
const forecastsSchema = z.object({
  payload: z.array(
    z.object({
      meetingDt: z.iso.date(),
      reportingDt: z.iso.date(),
      rateRange: z.array(rangeSchema).min(1),
    }),
  ),
});
const historySchema = z.object({
  payload: z.array(
    z
      .object({
        ...rateBounds,
        meetingDt: z.iso.date(),
      })
      .refine(({ lowerRt, upperRt }) => lowerRt <= upperRt),
  ),
});
const dayMs = 24 * 60 * MINUTE_MS;
const unavailable = { state: FED_WATCH_STATE.UNAVAILABLE } as const;

function nextDailyRefresh(timestamp: number) {
  const day = Math.floor((timestamp - CME_REFRESH_OFFSET_MS) / dayMs);
  return (day + 1) * dayMs + CME_REFRESH_OFFSET_MS;
}

export function createFedWatchReader({
  apiId = process.env.CME_FEDWATCH_API_ID,
  apiPassword = process.env.CME_FEDWATCH_API_PASSWORD,
  request = fetch,
  now = Date.now,
}: FedWatchOptions = {}): FedWatchReader {
  let cached: FedWatchCache | undefined;

  async function getJson(url: string, init: RequestInit) {
    const response = await request(url, {
      ...init,
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      redirect: "error",
    });
    if (!response.ok) throw new Error("FedWatch data is unavailable.");
    return response.json();
  }

  async function load(
    credential: string,
    meetingDay: string,
    previousDay: string | undefined,
    reportThrough: string,
  ): Promise<FedWatchSnapshot> {
    const tokenPayload = await getJson(CME_TOKEN_URL, {
      method: HTTP_METHOD.POST,
      headers: { Authorization: "Basic " + credential },
      body: new URLSearchParams({ grant_type: "client_credentials" }),
    });
    const { access_token: token } = tokenSchema.parse(tokenPayload);

    function cme(endpoint: string) {
      return getJson(CME_FEDWATCH_BASE_URL + endpoint, {
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + token,
          "CME-Application-Name": CME_CLIENT_NAME,
          "CME-Application-Vendor": CME_CLIENT_NAME,
          "CME-Application-Version": CME_CLIENT_VERSION,
          "CME-Request-ID": randomUUID(),
          "User-Agent": CME_CLIENT_NAME + "/" + CME_CLIENT_VERSION,
        },
      });
    }

    const query = new URLSearchParams({ meetingDt: meetingDay, limit: "1" });
    const [forecastData, historyData] = await Promise.all([
      cme("/forecasts?" + query),
      cme("/meetings/history?limit=3"),
    ]);
    const { payload: forecasts } = forecastsSchema.parse(forecastData);
    const { payload: history } = historySchema.parse(historyData);
    const forecast = forecasts.find(
      ({ meetingDt, reportingDt }) =>
        meetingDt === meetingDay &&
        reportingDt <= reportThrough &&
        reportingDt <= meetingDay &&
        (!previousDay || reportingDt >= previousDay),
    );
    if (!forecast) return unavailable;

    const { reportingDt, rateRange } = forecast;
    const baseline = history
      .filter(
        ({ meetingDt }) =>
          meetingDt < meetingDay &&
          meetingDt <= reportingDt &&
          (!previousDay || meetingDt >= previousDay),
      )
      .toSorted((a, b) => b.meetingDt.localeCompare(a.meetingDt))[0];
    const distinctRanges = new Set(
      rateRange.map(({ lowerRt, upperRt }) => lowerRt + ":" + upperRt),
    );
    const total = rateRange.reduce(
      (sum, row) => sum + (row.probability ?? 0),
      0,
    );
    if (
      !baseline ||
      distinctRanges.size !== rateRange.length ||
      Math.abs(total - 1) > CME_PROBABILITY_TOLERANCE
    ) {
      return unavailable;
    }

    const hike = rateRange.reduce(
      (sum, { lowerRt, upperRt, probability }) =>
        lowerRt > baseline.lowerRt && upperRt > baseline.upperRt
          ? sum + (probability ?? 0)
          : sum,
      0,
    );
    return {
      state: FED_WATCH_STATE.READY,
      meetingDay,
      asOf: reportingDt,
      hikeProbability: Math.min(1, hike),
    };
  }

  return async function read() {
    if (!apiId?.trim() || !apiPassword?.trim())
      return { state: FED_WATCH_STATE.NOT_CONFIGURED };

    const timestamp = now();
    const { next, previous } = fomcDecisionWindow(timestamp);
    if (!next) return unavailable;
    const meetingDay = next.slice(0, 10);
    if (cached?.meetingDay === meetingDay && timestamp < cached.refreshAt)
      return cached.value;

    const credential = Buffer.from(apiId.trim() + ":" + apiPassword).toString(
      "base64",
    );
    const entry: FedWatchCache = {
      meetingDay,
      refreshAt: Infinity,
      value: load(
        credential,
        meetingDay,
        previous?.slice(0, 10),
        new Date(timestamp).toISOString().slice(0, 10),
      )
        .catch(() => unavailable)
        .then((snapshot) => {
          entry.refreshAt =
            snapshot.state === FED_WATCH_STATE.READY
              ? nextDailyRefresh(timestamp)
              : now() + CME_RETRY_MS;
          return snapshot;
        }),
    };
    cached = entry;
    return entry.value;
  };
}
