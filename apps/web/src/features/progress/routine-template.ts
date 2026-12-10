import type { ProgressInput } from "@liquidation/domain/progress/types";
import { LANGUAGE } from "../../shared/constants.ts";

export function defaultRoutine(language: string): ProgressInput["routine"] {
  return language === LANGUAGE.UKRAINIAN
    ? {
        plan: "Перевірити план · 10 хв",
        examples: "Розмітити приклади · 20–30 хв",
        journal: "Розібрати угоди · 15–20 хв",
        practice: "Вправа на навичку місяця · 15–30 хв",
      }
    : {
        plan: "Check the plan · 10 min",
        examples: "Annotate examples · 20–30 min",
        journal: "Review trades · 15–20 min",
        practice: "Practice the monthly skill · 15–30 min",
      };
}
