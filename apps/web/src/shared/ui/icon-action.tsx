import {
  PencilIcon,
  RestoreIcon,
  TrashIcon,
  VoidIcon,
} from "./action-icons.tsx";
import { ICON_ACTION } from "./constants.ts";
import type { IconActionProps } from "./types.ts";

const glyphs = {
  [ICON_ACTION.EDIT]: PencilIcon,
  [ICON_ACTION.DELETE]: TrashIcon,
  [ICON_ACTION.VOID]: VoidIcon,
  [ICON_ACTION.RESTORE]: RestoreIcon,
};

export function IconAction({ icon, label, ...target }: IconActionProps) {
  const remove = icon === ICON_ACTION.DELETE;
  const Glyph = glyphs[icon];
  const attributes = {
    "aria-label": label,
    title: label,
  };
  const style = remove
    ? "secondary icon-action record-delete"
    : "secondary icon-action";
  if (target.href !== undefined) {
    return (
      <a
        className={"action-link " + style}
        href={target.href}
        onClick={target.onClick}
        {...attributes}
      >
        <Glyph />
      </a>
    );
  }
  return (
    <button
      {...attributes}
      type="button"
      className={style}
      disabled={target.disabled}
      aria-haspopup={target["aria-haspopup"]}
      aria-expanded={target["aria-expanded"]}
      aria-controls={target["aria-controls"]}
      onClick={target.onClick}
    >
      <Glyph />
    </button>
  );
}
