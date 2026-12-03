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

export const TOOLTIP = {
  gap: 7,
  margin: 10,
  closeDelay: 180,
  touchPointer: "touch",
} as const;

export const RECORD_ROW_CONTROL =
  "a, button, input, select, textarea, label, summary, dialog, [role='button'], [contenteditable='true']";
