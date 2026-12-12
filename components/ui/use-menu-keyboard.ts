"use client";

import { useEffect, useRef } from "react";

// Arrow-key + Enter + Escape navigation for a list of menu items.
// Usage: attach the returned ref to the menu container; items must be
// focusable elements (buttons). Home/End jump to first/last.
export function useMenuKeyboard(open: boolean, onSelect?: () => void) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    if (!el) return;
    const items = () =>
      Array.from(
        el.querySelectorAll<HTMLElement>('[role="menuitem"], button:not([disabled]), a:not([disabled])')
      );

    function onKey(e: KeyboardEvent) {
      const list = items();
      const i = list.indexOf(document.activeElement as HTMLElement);
      if (e.key === "ArrowDown") {
        e.preventDefault();
        list[(i + 1) % list.length]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        list[(i - 1 + list.length) % list.length]?.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        list[0]?.focus();
      } else if (e.key === "End") {
        e.preventDefault();
        list[list.length - 1]?.focus();
      } else if (e.key === "Enter" || e.key === " ") {
        if (i >= 0) {
          e.preventDefault();
          (document.activeElement as HTMLElement).click();
          onSelect?.();
        }
      }
    }

    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, [open, onSelect]);

  return ref;
}
