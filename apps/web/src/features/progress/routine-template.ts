import type { ProgressInput } from "@liquidation/domain/progress/types";
import { LANGUAGE } from "../../shared/constants.ts";

export function defaultRoutine(language: string): ProgressInput["routine"] {
  return language === LANGUAGE.UKRAINIAN
    ? {
        plan: "Аналіз ринку",
        examples: "Торгові плани",
        journal: "Теорія і навчання",
        practice: "DRC",
      }
    : {
        plan: "Market analysis",
        examples: "Trading plans",
        journal: "Theory and study",
        practice: "DRC",
      };
}
