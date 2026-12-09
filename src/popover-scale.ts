"use strict";

/** 悬浮卡整体缩放：70%–140%，默认 100%。 */
export const POPOVER_SCALE_MIN = 0.7;
export const POPOVER_SCALE_MAX = 1.4;

export function normalizePopoverScale(value: unknown): number {
  if (value === null || value === undefined || value === "") return 1;
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.min(POPOVER_SCALE_MAX, Math.max(POPOVER_SCALE_MIN, Math.round(n * 100) / 100));
}
