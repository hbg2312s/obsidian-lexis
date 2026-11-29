"use strict";

/** 词典的"在哪些文件夹显示/隐藏"规则；空数组表示不限。 */
export interface FolderVisibilityRule {
  showIn?: string[];
  hideIn?: string[];
}

export function normalizeFolder(value: string): string {
  return String(value || "").trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

/** path 是否落在 folder 之内（含 folder 本身）。 */
export function folderContains(folder: string, path: string): boolean {
  const scope = normalizeFolder(folder);
  const target = normalizeFolder(path);
  if (!scope || !target) return false;
  return target === scope || target.startsWith(`${scope}/`);
}

/**
 * 判断某个词典的词条是否应该在当前笔记里高亮。
 * - 隐藏范围优先：命中任何一条就不显示；
 * - 显示范围非空时，必须落在其中一条之内；
 * - 拿不到笔记路径（浏览器、PDF 提取等）时不做限制，避免误伤。
 */
export function dictionaryVisibleIn(rule: FolderVisibilityRule, path?: string | null): boolean {
  const hide = (rule.hideIn || []).filter(Boolean);
  const show = (rule.showIn || []).filter(Boolean);
  if (!hide.length && !show.length) return true;
  if (!path) return true;
  if (hide.some((folder) => folderContains(folder, path))) return false;
  if (show.length && !show.some((folder) => folderContains(folder, path))) return false;
  return true;
}