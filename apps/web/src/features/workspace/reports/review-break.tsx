import {
  PERIOD,
  REVIEW_BREAK_REASON,
  WORKSPACE_RECORD,
} from "@liquidation/domain/workspace/constants";
import {
  calendarDate,
  periodBounds,
} from "@liquidation/domain/workspace/period";
import type {
  PreparationPeriod,
  ReviewBreaks,
} from "@liquidation/domain/workspace/types";
import { useLocale } from "../../../shared/messages.ts";
import { Panel } from "../../../shared/ui/layout.tsx";
import { SelectField } from "../../../shared/ui/select-field.tsx";
import { useJournal } from "../../journal/data/store.ts";
import { useWorkspaceSave } from "../use-workspace-save.ts";
import { WorkspaceFeedback } from "../workspace-feedback.tsx";
import { useReportIndexMessages } from "./index-messages.ts";

export function ReviewBreak({
  kind,
  start,
}: {
  kind: PreparationPeriod;
  start: string;
}) {
  const m = useReportIndexMessages();
  const { format } = useLocale();
  const reason = useJournal(
    (state) => state.workspace.reviewBreaks?.[kind][start],
  );
  const { save, status, saving } = useWorkspaceSave();
  const reasons = Object.values(REVIEW_BREAK_REASON);
  const { through } = periodBounds(kind, start);
  function update(reason: ReviewBreaks[PreparationPeriod][string] | null) {
    return save({ record: WORKSPACE_RECORD.REVIEW_BREAK, kind, start, reason });
  }

  return (
    <Panel
      title={m.breakTitle}
      detail={format.day.formatRange(
        calendarDate(start),
        calendarDate(through),
      )}
    >
      <p>{kind === PERIOD.DAY ? m.dailyBreakHelp : m.weeklyBreakHelp}</p>
      {reason ? (
        <div className="workspace-actions">
          <strong>
            {m.skipped} · {m[reason]}
          </strong>
          <button
            className="secondary"
            type="button"
            disabled={saving}
            onClick={() => void update(null)}
          >
            {m.removeBreak}
          </button>
        </div>
      ) : (
        <form
          className="workspace-actions"
          onSubmit={(event) => {
            event.preventDefault();
            const value = new FormData(event.currentTarget).get("reason");
            const selected = reasons.find((item) => item === value);
            if (selected) void update(selected);
          }}
        >
          <SelectField
            name="reason"
            label={m.breakReason}
            defaultValue=""
            required
            disabled={saving}
          >
            <option value="" disabled>
              {m.pickBreakReason}
            </option>
            {reasons.map((item) => (
              <option value={item} key={item}>
                {m[item]}
              </option>
            ))}
          </SelectField>
          <button className="secondary" type="submit" disabled={saving}>
            {m.saveBreak}
          </button>
        </form>
      )}
      <WorkspaceFeedback status={status} />
    </Panel>
  );
}
