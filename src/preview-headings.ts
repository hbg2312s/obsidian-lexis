"use strict";

/**
 * 预览用的 Markdown 清理：只丢掉"整节没有任何内容"的标题。
 * 旧实现的正则会把"只有子标题、正文挂在更深层标题下"的父标题也一起删掉，
 * 于是 `## 释义` + `### 名词` 这种结构在悬浮卡里层级塌掉。
 */

const HEADING = /^(#{1,6})[ \t]+(.*)$/;
const FENCE = /^[ \t]*(?:```|~~~)/;

/** 标题行所在的节里是否有内容；只有子标题也算有内容。 */
export function headingHasContent(lines: string[], index: number, level: number): boolean {
  let fenced = false;
  for (let cursor = index + 1; cursor < lines.length; cursor++) {
    const line = lines[cursor];
    if (FENCE.test(line)) return true; // 代码块本身就是内容
    if (fenced) continue;
    const match = HEADING.exec(line);
    if (match) {
      if (match[1].length <= level) return false; // 同级或更高标题：本节结束
      return true; // 更深层标题：子树有内容
    }
    if (line.trim()) return true;
  }
  return false;
}

/** 删掉空小节标题，保留"靠子标题承载内容"的父标题。 */
export function dropEmptyHeadings(markdown: string): string {
  const lines = String(markdown ?? "").split("\n");
  const keep = lines.map(() => true);
  let fenced = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (FENCE.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const match = HEADING.exec(line);
    if (!match) continue;
    if (!headingHasContent(lines, index, match[1].length)) keep[index] = false;
  }
  return lines
    .filter((_, index) => keep[index])
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}