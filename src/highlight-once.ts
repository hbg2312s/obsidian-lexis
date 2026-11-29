"use strict";

/**
 * 找出每个词条在整篇文本里第一次出现的位置（字符偏移）。
 * 实时预览只有可视区域能拿到装饰，要靠这张表判断"当前这个匹配是不是全文首次"。
 */
export function firstMatchOffsets(
  text: string,
  pattern: string | null,
  resolveKey: (value: string) => string,
): Map<string, number> {
  const offsets = new Map<string, number>();
  if (!text || !pattern) return offsets;
  const regex = new RegExp(pattern, "gi");
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text))) {
    const key = resolveKey(match[0]);
    if (key && !offsets.has(key)) offsets.set(key, match.index);
    if (!match[0].length) regex.lastIndex++;
  }
  return offsets;
}