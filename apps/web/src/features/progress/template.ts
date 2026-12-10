import { defaultProgressGoals } from "@liquidation/domain/progress/config";
import type { ProgressInput } from "@liquidation/domain/progress/types";
import { LANGUAGE } from "../../shared/constants.ts";
import { defaultRoutine } from "./routine-template.ts";

const en = [
  [
    "Baseline and data audit",
    "A baseline report with reviewed data, costs, results, drawdown and mistakes.",
    "Verify recorded fills and costs.",
    "Save the baseline report.",
  ],
  [
    "Define one trading model",
    "A playbook with entry, invalidation and the conditions in which it applies.",
    "Write the setup and its invalidation.",
    "List the conditions that rule an entry out.",
  ],
  [
    "Build a sample library",
    "Winning and losing examples annotated with the same criteria.",
    "Record examples with charts.",
    "Mark the rule that each example met or broke.",
  ],
  [
    "Practice setup recognition",
    "A replay log of decisions made before seeing the following candles.",
    "Rate examples in replay.",
    "Record which conditions you confused.",
  ],
  [
    "Measure market conditions",
    "A comparison of conditions with sample size, costs and outcomes.",
    "Label the conditions consistently.",
    "Compare the counts and results.",
  ],
  [
    "Midyear audit",
    "A conclusion about which part of the process needs work.",
    "Review the baseline and current evidence.",
    "Choose the next focus.",
  ],
  [
    "Address a repeated mistake",
    "A written safeguard and a record of mistake frequency.",
    "Choose one mistake and define it precisely.",
    "Record frequency before and after the safeguard.",
  ],
  [
    "Test on new observations",
    "A fresh sample recorded with the chosen rules.",
    "Save the rules before collecting the sample.",
    "Review the new observations.",
  ],
  [
    "Review exits",
    "A test of one exit or management hypothesis.",
    "Write a measurable exit hypothesis.",
    "Record the comparison and conclusion.",
  ],
  [
    "Check robustness",
    "A comparison across periods and with the largest individual outcomes excluded.",
    "Compare the result across time windows.",
    "Check how much the largest trades affect it.",
  ],
  [
    "Simplify the process",
    "A playbook revision with a record of what changed and why.",
    "Identify redundant rules.",
    "Record the revision and its reason.",
  ],
  [
    "Review the year",
    "A comparison against the baseline and a focus for the next cycle.",
    "Compare process and financial results with the baseline.",
    "Set the next development focus.",
  ],
] as const;

const uk = [
  [
    "Перевірка даних і базовий звіт",
    "Звіт із перевіреними угодами, витратами, результатом, просадкою та помилками.",
    "Звірити записи угод і витрати.",
    "Зберегти базовий звіт.",
  ],
  [
    "Опис однієї торгової моделі",
    "Плейбук із правилами входу, скасування й умовами застосування.",
    "Описати сетап та його скасування.",
    "Записати, за яких умов вхід пропускаю.",
  ],
  [
    "Бібліотека прикладів",
    "Вдалі й невдалі приклади з однаковою розміткою.",
    "Зібрати приклади з графіками.",
    "Позначити виконані або порушені правила.",
  ],
  [
    "Розпізнавання сетапу",
    "Журнал рішень у реплеї до появи наступних свічок.",
    "Оцінити приклади в реплеї.",
    "Записати, які ознаки плутав.",
  ],
  [
    "Оцінка ринкових умов",
    "Порівняння режимів із кількістю угод, витратами й результатом.",
    "Послідовно оцінити умови.",
    "Порівняти вибірки й результати.",
  ],
  [
    "Проміжний аудит",
    "Висновок про те, яка частина процесу потребує роботи.",
    "Звіритися з базовим звітом і поточними записами.",
    "Обрати наступний фокус.",
  ],
  [
    "Робота над повторюваною помилкою",
    "Записаний запобіжник і частота помилки до й після.",
    "Обрати одну помилку й точно її описати.",
    "Зафіксувати частоту та виконання запобіжника.",
  ],
  [
    "Перевірка на нових спостереженнях",
    "Нова вибірка, зібрана за обраними правилами.",
    "Зберегти правила до початку спостережень.",
    "Розібрати нові приклади.",
  ],
  [
    "Дослідження виходів",
    "Перевірка однієї гіпотези щодо виходу або ведення позиції.",
    "Записати вимірювану гіпотезу.",
    "Зберегти порівняння й висновок.",
  ],
  [
    "Перевірка стійкості",
    "Порівняння кількох періодів і результату без найбільших окремих угод.",
    "Порівняти результати різних періодів.",
    "Перевірити вплив найбільших угод.",
  ],
  [
    "Спрощення процесу",
    "Нова версія плейбука з причинами змін.",
    "Знайти зайві правила.",
    "Записати зміни та їх причини.",
  ],
  [
    "Підсумки року",
    "Порівняння з базовим звітом і фокус наступного циклу.",
    "Зіставити процес і фінансові показники з базовими.",
    "Визначити наступну навичку.",
  ],
] as const;

export function defaultProgress(day: string, language: string): ProgressInput {
  return {
    start: day.slice(0, 7) + "-01",
    goals: defaultProgressGoals(),
    milestones: (language === LANGUAGE.UKRAINIAN ? uk : en).map(
      ([focus, outcome, ...tasks]) => ({
        focus,
        outcome,
        tasks: tasks.map((text) => ({ text, done: false })),
        evidence: "",
      }),
    ),
    routine: defaultRoutine(language),
  };
}
