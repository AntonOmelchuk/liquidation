import { FED_WATCH_STATE } from "@liquidation/domain/market/constants";
import { fomcDecisionWindow } from "@liquidation/domain/market/fomc";
import { expect, test, vi } from "vitest";
import { createFedWatchReader } from "../../../../apps/local-server/src/market/fed-watch.ts";

const credentials = { apiId: "test-id", apiPassword: "test-password" };
const meeting = "2026-12-09";
const asOf = "2026-11-27";
const ranges = [
  { lowerRt: 325, upperRt: 350, probability: 0.2 },
  { lowerRt: 350, upperRt: 375, probability: 0.65 },
  { lowerRt: 375, upperRt: 400, probability: 0.1 },
  { lowerRt: 400, upperRt: 425, probability: 0.05 },
  { lowerRt: 425, upperRt: 450, probability: null },
];

function provider(
  forecast = { meetingDt: meeting, reportingDt: asOf, rateRange: ranges },
  baseline = { meetingDt: "2026-10-28", lowerRt: 350, upperRt: 375 },
) {
  return vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input));
    const headers = new Headers(init?.headers);
    expect(init?.redirect).toBe("error");
    if (url.hostname === "auth.cmegroup.com") {
      expect(url.href).toBe("https://auth.cmegroup.com/as/token.oauth2");
      expect(init?.method).toBe("POST");
      expect(String(init?.body)).toBe("grant_type=client_credentials");
      expect(headers.get("Authorization")).toBe(
        "Basic " + Buffer.from("test-id:test-password").toString("base64"),
      );
      return Response.json({ access_token: "test-token" });
    }
    expect(url.origin).toBe("https://markets.api.cmegroup.com");
    expect(headers.get("Authorization")).toBe("Bearer test-token");
    expect(headers.get("CME-Application-Name")).toBe("Liquidation");
    expect(headers.get("CME-Application-Vendor")).toBe("Liquidation");
    expect(headers.get("CME-Application-Version")).toBeTruthy();
    expect(headers.get("CME-Request-ID")).toBeTruthy();
    expect(headers.get("User-Agent")).toContain("Liquidation");
    if (url.pathname === "/fedwatch/v1/forecasts") {
      expect(url.searchParams.get("meetingDt")).toBe(meeting);
      return Response.json({ payload: [forecast] });
    }
    expect(url.pathname).toBe("/fedwatch/v1/meetings/history");
    return Response.json({ payload: [baseline] });
  });
}

test("combines higher ranges and caches the snapshot until the next daily release", async () => {
  let timestamp = Date.parse("2026-11-30T13:00:00Z");
  const request = provider();
  const read = createFedWatchReader({
    ...credentials,
    request,
    now: () => timestamp,
  });
  const [first, second] = await Promise.all([read(), read()]);
  expect(first).toEqual({
    state: FED_WATCH_STATE.READY,
    meetingDay: meeting,
    asOf,
    hikeProbability: expect.closeTo(0.15),
  });
  expect(second).toBe(first);
  timestamp = Date.parse("2026-12-01T01:59:59Z");
  await read();
  expect(request).toHaveBeenCalledTimes(3);
  timestamp = Date.parse("2026-12-01T02:00:00Z");
  await read();
  expect(request).toHaveBeenCalledTimes(6);
});

test("distinguishes a valid zero probability from missing credentials", async () => {
  const now = () => Date.parse("2026-11-30T13:00:00Z");
  const request = provider({
    meetingDt: meeting,
    reportingDt: asOf,
    rateRange: [{ lowerRt: 350, upperRt: 375, probability: 1 }],
  });
  expect(
    await createFedWatchReader({ apiId: "", apiPassword: "", request, now })(),
  ).toEqual({
    state: FED_WATCH_STATE.NOT_CONFIGURED,
  });
  expect(request).not.toHaveBeenCalled();
  expect(
    await createFedWatchReader({ ...credentials, request, now })(),
  ).toMatchObject({
    state: FED_WATCH_STATE.READY,
    hikeProbability: 0,
  });
});

test.each([
  { meetingDt: "2027-01-27", reportingDt: asOf, rateRange: ranges },
  { meetingDt: meeting, reportingDt: "2026-10-27", rateRange: ranges },
  { meetingDt: meeting, reportingDt: asOf, rateRange: ranges.slice(1) },
])("does not show a mismatched or incomplete forecast", async (forecast) => {
  const now = () => Date.parse("2026-11-30T13:00:00Z");
  const read = createFedWatchReader({
    ...credentials,
    request: provider(forecast),
    now,
  });
  expect(await read()).toEqual({ state: FED_WATCH_STATE.UNAVAILABLE });
});

test("advances at announcement time and skips the 2027 strategic meeting", () => {
  expect(fomcDecisionWindow(Date.parse("2026-12-09T18:59:59Z")).next).toBe(
    "2026-12-09T19:00:00Z",
  );
  expect(fomcDecisionWindow(Date.parse("2026-12-09T19:00:00Z"))).toEqual({
    previous: "2026-12-09T19:00:00Z",
    next: "2027-01-27T19:00:00Z",
  });
  expect(fomcDecisionWindow(Date.parse("2027-10-26T18:00:00Z")).next).toBe(
    "2027-11-17T19:00:00Z",
  );
});
