import type { SelectionPillAction, SelectionPillOrder } from "./types";

/** 药丸能放的按钮，也是设置里勾选项的顺序。 */
export const SELECTION_PILL_ACTIONS: readonly SelectionPillAction[] = ["add", "lookup", "dictionary", "alias"];

export const SELECTION_PILL_ORDERS: readonly SelectionPillOrder[] = [
  "add-dictionary-alias",
  "add-alias-dictionary",
  "dictionary-add-alias",
  "dictionary-alias-add",
  "alias-add-dictionary",
  "alias-dictionary-add",
];

export function selectionPillActions(order: SelectionPillOrder | undefined): SelectionPillAction[] {
  const value = order && SELECTION_PILL_ORDERS.includes(order)
    ? order
    : "add-dictionary-alias";
  return value.split("-") as SelectionPillAction[];
}

/**
 * 读取自定义按钮列表：数组就按数组（允许空，表示一个都不显示），
 * 没存过数组时退回旧的三选一顺序设置。
 */
export function normalizePillActions(value: unknown, legacyOrder?: SelectionPillOrder): SelectionPillAction[] {
  if (!Array.isArray(value)) return selectionPillActions(legacyOrder);
  const seen = new Set<SelectionPillAction>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    if (!(SELECTION_PILL_ACTIONS as readonly string[]).includes(item)) continue;
    seen.add(item as SelectionPillAction);
  }
  return [...seen];
}