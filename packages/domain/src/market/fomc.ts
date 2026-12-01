import { FOMC_DECISIONS_UTC } from "./constants.ts";

export function fomcDecisionWindow(now: number) {
  const index = FOMC_DECISIONS_UTC.findIndex((at) => Date.parse(at) > now);
  return {
    previous: index > 0 ? FOMC_DECISIONS_UTC[index - 1] : undefined,
    next: index >= 0 ? FOMC_DECISIONS_UTC[index] : undefined,
  };
}
