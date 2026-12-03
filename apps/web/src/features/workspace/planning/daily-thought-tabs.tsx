import { useId, useState } from "react";
import type { KeyboardEvent } from "react";
import { KEYBOARD_KEY } from "../../../shared/ui/constants.ts";
import { DAILY_THOUGHT_TAB, DAILY_THOUGHT_TABS } from "./constants.ts";
import { usePlanningMessages } from "./messages.ts";
import type { DailyThoughtTab, DailyThoughtTabsProps } from "./types.ts";

export function DailyThoughtTabs({
  available,
  children,
}: DailyThoughtTabsProps) {
  const m = usePlanningMessages();
  const id = useId();
  const [tab, setTab] = useState<DailyThoughtTab>(DAILY_THOUGHT_TAB.THOUGHTS);
  if (!available) return children;

  const labels = {
    [DAILY_THOUGHT_TAB.THOUGHTS]: m.thoughts,
    [DAILY_THOUGHT_TAB.SESSION]: m.sessionPreparation,
  };
  const tabId = (value: DailyThoughtTab) => id + "-tab-" + value;
  const panelId = (value: DailyThoughtTab) => id + "-panel-" + value;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    let next: DailyThoughtTab;
    switch (event.key) {
      case KEYBOARD_KEY.HOME:
        next = DAILY_THOUGHT_TAB.THOUGHTS;
        break;
      case KEYBOARD_KEY.END:
        next = DAILY_THOUGHT_TAB.SESSION;
        break;
      case KEYBOARD_KEY.LEFT:
      case KEYBOARD_KEY.RIGHT:
        next = DAILY_THOUGHT_TABS.find((value) => value !== tab) ?? tab;
        break;
      default:
        return;
    }
    event.preventDefault();
    setTab(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <>
      <div
        className="thought-view-tabs"
        role="tablist"
        aria-label={m.todayThoughts}
      >
        {DAILY_THOUGHT_TABS.map((value) => (
          <button
            key={value}
            id={tabId(value)}
            type="button"
            className="secondary"
            role="tab"
            aria-selected={tab === value}
            aria-controls={panelId(value)}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => setTab(value)}
            onKeyDown={onKeyDown}
          >
            {labels[value]}
          </button>
        ))}
      </div>
      <div
        id={panelId(DAILY_THOUGHT_TAB.THOUGHTS)}
        role="tabpanel"
        aria-labelledby={tabId(DAILY_THOUGHT_TAB.THOUGHTS)}
        tabIndex={0}
        hidden={tab !== DAILY_THOUGHT_TAB.THOUGHTS}
      >
        {children}
      </div>
      <div
        id={panelId(DAILY_THOUGHT_TAB.SESSION)}
        role="tabpanel"
        aria-labelledby={tabId(DAILY_THOUGHT_TAB.SESSION)}
        tabIndex={0}
        hidden={tab !== DAILY_THOUGHT_TAB.SESSION}
      >
        <section className="session-preparation">
          <h3>{m.affirmation}</h3>
          <blockquote>{m.affirmationText}</blockquote>
          <h3>{m.visualization}</h3>
          <ol>
            {m.visualizationSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
