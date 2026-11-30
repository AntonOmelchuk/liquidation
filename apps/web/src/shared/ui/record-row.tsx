import { isText } from "@liquidation/domain/shared/guards";
import { RECORD_ROW_CONTROL } from "./constants.ts";
import type { RecordRowProps } from "./types.ts";
import "./record-table.css";

export function RecordRow({ openRecord, className, ...props }: RecordRowProps) {
  return (
    <tr
      {...props}
      className={className ? "record-row " + className : "record-row"}
      onClick={(event) => {
        const target = event.target;
        if (
          event.defaultPrevented ||
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey ||
          !(target instanceof Element) ||
          target.closest(RECORD_ROW_CONTROL)
        ) {
          return;
        }

        const selection = window.getSelection();
        if (
          selection &&
          !selection.isCollapsed &&
          selection.containsNode(event.currentTarget, true)
        )
          return;

        if (isText(openRecord)) window.location.hash = openRecord;
        else openRecord();
      }}
    />
  );
}
