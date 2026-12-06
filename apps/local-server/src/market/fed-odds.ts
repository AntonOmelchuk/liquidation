import { z } from "zod";
import {
  FED_ODDS_API_URL,
  FED_ODDS_BASIS,
  FED_ODDS_OUTCOME,
  FED_ODDS_ROUNDING_TOLERANCE,
  FED_ODDS_USER_AGENT,
  FED_ODDS_VENUE,
} from "./constants.ts";
import { fetchMacroSource } from "./macro-source.ts";
import type { FedOddsSnapshot } from "./types.ts";

const feedSchema = z.object({
  meeting: z.object({ date: z.iso.date(), decision: z.null().optional() }),
  basis: z.literal(FED_ODDS_BASIS),
  series: z.array(z.unknown()),
});
const futuresRowSchema = z.object({
  day: z.iso.date(),
  venue: z.literal(FED_ODDS_VENUE),
  outcome: z.enum(FED_ODDS_OUTCOME),
  probability: z.number().min(0).max(1),
});

function hikeProbabilities(outcomes: ReadonlyMap<string, number>) {
  const total = [...outcomes.values()].reduce((sum, value) => sum + value, 0);
  if (total > 1 + FED_ODDS_ROUNDING_TOLERANCE) return null;

  const hike25 = outcomes.get(FED_ODDS_OUTCOME.HIKE_25);
  const largerHike = outcomes.get(FED_ODDS_OUTCOME.HIKE_50);
  // A missing outcome carries no price. A full distribution accounts for
  // its probability mass, allowing a total even when one bucket is absent.
  const completeDistribution =
    Math.abs(1 - total) <= FED_ODDS_ROUNDING_TOLERANCE;
  const haveBothHikes = hike25 !== undefined && largerHike !== undefined;
  return {
    hike25Probability: hike25 ?? null,
    hikeProbability:
      completeDistribution || haveBothHikes
        ? Math.min(1, (hike25 ?? 0) + (largerHike ?? 0))
        : null,
  };
}

export async function readFedOdds(
  request: typeof fetch,
  meetingDay: string,
  timestamp: number,
): Promise<FedOddsSnapshot> {
  const url = new URL(FED_ODDS_API_URL);
  url.searchParams.set("meeting", meetingDay);
  const response = await fetchMacroSource(request, url, "application/json", {
    "User-Agent": FED_ODDS_USER_AGENT,
  });
  const feed = feedSchema.parse(await response.json());
  if (feed.meeting.date !== meetingDay)
    throw new Error("Fed odds are for a different meeting.");

  const today = new Date(timestamp).toISOString().slice(0, 10);
  const snapshots = new Map<string, Map<string, number>>();
  for (const candidate of feed.series) {
    const row = futuresRowSchema.safeParse(candidate);
    if (!row.success) continue;
    const { day, outcome, probability } = row.data;
    if (day > today || day > meetingDay) continue;

    const outcomes = snapshots.get(day) ?? new Map<string, number>();
    const existing = outcomes.get(outcome);
    if (existing !== undefined && existing !== probability)
      throw new Error("Conflicting futures odds for the same outcome and day.");
    outcomes.set(outcome, probability);
    snapshots.set(day, outcomes);
  }

  const [day, previousDay] = [...snapshots.keys()].sort().reverse();
  const current = snapshots.get(day);
  const odds = current && hikeProbabilities(current);
  if (
    !odds ||
    (odds.hikeProbability === null && odds.hike25Probability === null)
  )
    throw new Error("Futures odds for the next FOMC decision are unavailable.");

  const prior = snapshots.get(previousDay);
  const previous = prior ? hikeProbabilities(prior)?.hikeProbability : null;
  return {
    day,
    meetingDay,
    ...odds,
    dailyChange:
      odds.hikeProbability !== null && previous != null
        ? odds.hikeProbability - previous
        : null,
  };
}
