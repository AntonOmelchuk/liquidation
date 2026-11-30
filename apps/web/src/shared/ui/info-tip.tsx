import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { KEYBOARD_KEY, TOOLTIP } from "./constants.ts";
import type { InfoTipProps } from "./types.ts";

function positionTip(trigger: HTMLElement, tip: HTMLElement) {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const width = viewport?.width ?? document.documentElement.clientWidth;
  const height = viewport?.height ?? document.documentElement.clientHeight;
  const { margin, gap } = TOOLTIP;
  const anchor = trigger.getBoundingClientRect();

  tip.style.maxInlineSize = `${Math.max(0, width - 2 * margin)}px`;
  tip.style.maxBlockSize = `${Math.max(0, height - 2 * margin)}px`;
  const { width: tipWidth, height: tipHeight } = tip.getBoundingClientRect();
  const right = left + width;
  const bottom = top + height;
  const centered = anchor.left + (anchor.width - tipWidth) / 2;
  const below = anchor.bottom + gap;
  const above = anchor.top - gap - tipHeight;
  const y = below + tipHeight <= bottom - margin ? below : above;
  const visible =
    anchor.right > left &&
    anchor.left < right &&
    anchor.bottom > top &&
    anchor.top < bottom;

  tip.style.left = `${Math.max(left + margin, Math.min(centered, right - tipWidth - margin))}px`;
  tip.style.top = `${Math.max(top + margin, y)}px`;
  tip.style.visibility = visible ? "visible" : "hidden";
}

export function InfoTip({ label, text }: InfoTipProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const tooltip = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  function show() {
    clearTimeout(closeTimer.current);
    setOpen(true);
  }

  function scheduleClose() {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      if (!trigger.current?.matches(":focus-visible")) setOpen(false);
    }, TOOLTIP.closeDelay);
  }

  useLayoutEffect(() => {
    const button = trigger.current;
    const tip = tooltip.current;
    if (!open || !button || !tip) return;

    const viewport = window.visualViewport;
    const update = () => positionTip(button, tip);
    const observer = new ResizeObserver(update);
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key === KEYBOARD_KEY.ESCAPE) setOpen(false);
    };
    const dismissOutside = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!button.contains(event.target) && !tip.contains(event.target)) {
        setOpen(false);
      }
    };

    update();
    observer.observe(button);
    observer.observe(tip);
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    viewport?.addEventListener("resize", update);
    document.addEventListener("keydown", dismissOnEscape);
    document.addEventListener("pointerdown", dismissOutside);

    return () => {
      clearTimeout(closeTimer.current);
      observer.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      viewport?.removeEventListener("resize", update);
      document.removeEventListener("keydown", dismissOnEscape);
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [open, text]);

  return (
    <span className="info-tip">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-describedby={id}
        onFocus={show}
        onBlur={() => setOpen(false)}
        onPointerEnter={(event) => {
          if (event.pointerType !== TOOLTIP.touchPointer) show();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== TOOLTIP.touchPointer) scheduleClose();
        }}
        onClick={show}
      >
        i
      </button>
      {createPortal(
        <span
          className="info-tip-content"
          id={id}
          role="tooltip"
          hidden={!open}
          ref={tooltip}
          onPointerEnter={() => clearTimeout(closeTimer.current)}
          onPointerLeave={scheduleClose}
        >
          {text}
        </span>,
        document.body,
      )}
    </span>
  );
}
