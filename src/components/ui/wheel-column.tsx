"use client";

import { useCallback, useEffect, useRef, type KeyboardEvent } from "react";

import { cn } from "@/lib/utils";

export const WHEEL_ITEM_HEIGHT = 44;
const VISIBLE_ITEMS = 5;
const SETTLE_DELAY_MS = 120;

export type WheelItem<T extends string | number> = { value: T; label: string };

/**
 * One scroll-snap column of a wheel picker (like the iOS date wheels).
 * Swipe, mouse wheel, click and the arrow keys all move the selection; the
 * item that rests on the centre band is the value.
 */
export function WheelColumn<T extends string | number>({
  label,
  items,
  value,
  onChange,
  className,
}: {
  label: string;
  items: readonly WheelItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const userScrolling = useRef(false);
  const selectedIndex = Math.max(0, items.findIndex((item) => item.value === value));

  const scrollToIndex = useCallback((index: number, behavior: ScrollBehavior) => {
    listRef.current?.scrollTo({ top: index * WHEEL_ITEM_HEIGHT, behavior });
  }, []);

  // Keep the wheel on the current value when it changes from outside
  // (opening the sheet, a day clamped by a shorter month…).
  useEffect(() => {
    const list = listRef.current;
    if (!list || userScrolling.current) return;
    if (Math.round(list.scrollTop / WHEEL_ITEM_HEIGHT) !== selectedIndex) scrollToIndex(selectedIndex, "auto");
  }, [selectedIndex, scrollToIndex]);

  useEffect(() => () => clearTimeout(settleTimer.current), []);

  function settle() {
    const list = listRef.current;
    if (!list) return;
    userScrolling.current = false;
    const index = Math.min(items.length - 1, Math.max(0, Math.round(list.scrollTop / WHEEL_ITEM_HEIGHT)));
    if (items[index] && items[index].value !== value) onChange(items[index].value);
  }

  function handleScroll() {
    userScrolling.current = true;
    clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(settle, SETTLE_DELAY_MS);
  }

  function select(index: number) {
    const next = items[Math.min(items.length - 1, Math.max(0, index))];
    if (!next) return;
    scrollToIndex(items.indexOf(next), "smooth");
    if (next.value !== value) onChange(next.value);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowDown: selectedIndex + 1,
      ArrowUp: selectedIndex - 1,
      PageDown: selectedIndex + 5,
      PageUp: selectedIndex - 5,
      Home: 0,
      End: items.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    select(moves[event.key]);
  }

  const padding = ((VISIBLE_ITEMS - 1) / 2) * WHEEL_ITEM_HEIGHT;

  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <div
        ref={listRef}
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`${label}-${selectedIndex}`.replace(/\s+/g, "-")}
        onScroll={handleScroll}
        onKeyDown={handleKeyDown}
        className="wheel-column relative overflow-y-scroll overscroll-contain rounded-lg outline-none [scrollbar-width:none] focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-scrollbar]:hidden"
        style={{
          height: VISIBLE_ITEMS * WHEEL_ITEM_HEIGHT,
          scrollSnapType: "y mandatory",
          paddingBlock: padding,
          maskImage: "linear-gradient(to bottom, transparent, black 32%, black 68%, transparent)",
        }}
      >
        {items.map((item, index) => (
          <div
            key={item.value}
            id={`${label}-${index}`.replace(/\s+/g, "-")}
            role="option"
            aria-selected={index === selectedIndex}
            onClick={() => select(index)}
            className={cn(
              "flex cursor-pointer items-center justify-center text-lg tabular-nums transition-[color,opacity] select-none",
              index === selectedIndex ? "font-medium text-foreground" : "text-muted-foreground",
            )}
            style={{ height: WHEEL_ITEM_HEIGHT, scrollSnapAlign: "center" }}
          >
            {item.label}
          </div>
        ))}
      </div>
    </div>
  );
}
