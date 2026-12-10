import { localDay, shiftDay } from "@liquidation/domain/workspace/period";
import { formatCompactDay } from "../../shared/format.ts";
import { DateText } from "../../shared/ui/date-text.tsx";
import { usePlanMessages } from "./messages.ts";
import "./plan-updated-badge.css";

export function PlanUpdatedBadge({
  value,
  today,
  relative,
  id,
}: {
  value: string;
  today: string;
  relative?: boolean;
  id?: string;
}) {
  const p = usePlanMessages();
  const day = localDay(value);
  const tone =
    day >= today ? "fresh" : day >= shiftDay(today, -3) ? "recent" : "old";
  return (
    <span className="plan-updated-badge" data-age={tone} id={id}>
      <DateText
        value={value}
        label={
          relative
            ? day === today
              ? p.updatedToday
              : day === shiftDay(today, -1)
                ? p.updatedYesterday
                : p.updated + " " + formatCompactDay(day)
            : undefined
        }
      />
    </span>
  );
}
