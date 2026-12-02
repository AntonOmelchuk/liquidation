import { useId, useState } from "react";
import { usePreferences } from "../../app/preferences.ts";
import { CheckboxField } from "../../shared/ui/checkbox-field.tsx";
import { useMarketMessages } from "./messages.ts";
import {
  playNewsReminderSound,
  prepareNewsReminderSound,
} from "./news-reminder-sound.ts";
import "./news-reminders.css";

export function NewsReminderSettings() {
  const m = useMarketMessages();
  const heading = useId();
  const enabled = usePreferences((state) => state.newsReminderSound);
  const update = usePreferences((state) => state.update);
  const [testFailed, setTestFailed] = useState(false);

  async function testSound() {
    const ready = await prepareNewsReminderSound();
    setTestFailed(!(ready && playNewsReminderSound()));
  }

  return (
    <section className="news-reminder-settings" aria-labelledby={heading}>
      <h3 id={heading}>{m.reminderSettings}</h3>
      <div className="news-reminder-settings-controls">
        <CheckboxField
          checked={enabled}
          onChange={(event) => {
            const checked = event.currentTarget.checked;
            update({ newsReminderSound: checked });
            if (checked) void prepareNewsReminderSound();
          }}
        >
          {m.reminderSound}
        </CheckboxField>
        <button
          className="secondary"
          type="button"
          onClick={() => void testSound()}
        >
          {m.testReminderSound}
        </button>
      </div>
      {testFailed && (
        <p className="subdued" role="status">
          {m.reminderSoundUnavailable}
        </p>
      )}
    </section>
  );
}
