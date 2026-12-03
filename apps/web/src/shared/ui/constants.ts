import { INSTRUMENT_ICON } from "@liquidation/domain/instruments/constants";
import type { InstrumentIcon } from "@liquidation/domain/instruments/types";
import type { InstrumentBadgeVisual } from "./types.ts";

export const ICON_ACTION = {
  EDIT: "edit",
  DELETE: "delete",
  VOID: "void",
  RESTORE: "restore",
} as const;
export const KEYBOARD_KEY = {
  ESCAPE: "Escape",
  ENTER: "Enter",
  DOWN: "ArrowDown",
  UP: "ArrowUp",
  LEFT: "ArrowLeft",
  RIGHT: "ArrowRight",
  HOME: "Home",
  END: "End",
} as const;

export const FLAG_EMOJI = /^\p{Regional_Indicator}{2}$/u;

export const INSTRUMENT_BADGE_SHAPE = {
  TEXT: "text",
  INGOTS: "ingots",
  DROP: "drop",
  DIAMOND: "diamond",
  BANDS: "bands",
  APPLE: "apple",
  TILES: "tiles",
  CHIP: "chip",
  BOLT: "bolt",
} as const;

const shape = INSTRUMENT_BADGE_SHAPE;
export const INSTRUMENT_BADGE_VISUALS = new Map(
  Object.entries({
    [INSTRUMENT_ICON.GOLD]: [shape.INGOTS],
    [INSTRUMENT_ICON.SILVER]: [shape.INGOTS],
    [INSTRUMENT_ICON.PLATINUM]: [shape.INGOTS],
    [INSTRUMENT_ICON.PALLADIUM]: [shape.INGOTS],
    [INSTRUMENT_ICON.NASDAQ_100]: [shape.TEXT, "100"],
    [INSTRUMENT_ICON.SP_500]: [shape.TEXT, "500"],
    [INSTRUMENT_ICON.DOW_30]: [shape.TEXT, "30"],
    [INSTRUMENT_ICON.DOLLAR_INDEX]: [shape.TEXT, "$"],
    [INSTRUMENT_ICON.DAX_40]: [shape.TEXT, "40"],
    [INSTRUMENT_ICON.FTSE_100]: [shape.TEXT, "100"],
    [INSTRUMENT_ICON.NIKKEI_225]: [shape.TEXT, "225"],
    [INSTRUMENT_ICON.EURO_STOXX_50]: [shape.TEXT, "50"],
    [INSTRUMENT_ICON.WTI]: [shape.DROP],
    [INSTRUMENT_ICON.BRENT]: [shape.DROP],
    [INSTRUMENT_ICON.BITCOIN]: [shape.TEXT, "₿"],
    [INSTRUMENT_ICON.ETHEREUM]: [shape.DIAMOND],
    [INSTRUMENT_ICON.SOLANA]: [shape.BANDS],
    [INSTRUMENT_ICON.APPLE]: [shape.APPLE],
    [INSTRUMENT_ICON.MICROSOFT]: [shape.TILES],
    [INSTRUMENT_ICON.NVIDIA]: [shape.CHIP, "N"],
    [INSTRUMENT_ICON.TESLA]: [shape.BOLT],
  } satisfies Record<InstrumentIcon, InstrumentBadgeVisual>),
);

export const TOOLTIP = {
  gap: 7,
  margin: 10,
  closeDelay: 180,
  touchPointer: "touch",
} as const;

export const RECORD_ROW_CONTROL =
  "a, button, input, select, textarea, label, summary, dialog, [role='button'], [contenteditable='true']";
