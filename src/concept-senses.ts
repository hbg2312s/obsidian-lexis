"use strict";

/**
 * 概念义项：一个「概念」笔记（标题即词位，如「概念 A」）的正文里用 ```lexis senses 块
 * 列出若干「义项」笔记（标题自带语境，如「概念A·尼采」），互不同名。
 * 这里只做纯解析，方便单测；渲染在 concept-senses-view.ts。
 */

export interface ConceptSense {
  /** 链接目标（已去掉 [[ ]] 与 |显示名）。 */
  link: string;
  /** 显示用短名：显式 |别名 > 行尾文字 > 链接目标。 */
  label: string;
}

const LINK = /\[\[([^[\]]+?)\]\]/;

/** 首词是 senses / 义项 才算义项块。 */
export function isSensesSource(source: string): boolean {
  const first = (source || "").trim().split(/\s+/)[0] || "";
  return first.toLowerCase() === "senses" || first === "义项";
}

/**
 * 从 ```lexis senses 块解析义项列表。
 * 每行取第一个 [[链接]]；支持 `[[目标|显示名]]`、`- [[目标]] 短名`、`[[目标]] — 短名`。
 * 忽略空行与不含链接的行；同目标按首次出现去重。
 */
export function parseSensesBlock(source: string): ConceptSense[] {
  if (!isSensesSource(source)) return [];
  const lines = (source || "").split(/\r?\n/);
  const out: ConceptSense[] = [];
  const seen = new Set<string>();
  let started = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (!started) {
      const first = line.split(/\s+/)[0].toLowerCase();
      if (first === "senses" || first === "义项") { started = true; continue; }
      started = true;
    }
    const match = LINK.exec(line);
    if (!match) continue;
    const inner = match[1].trim();
    const bar = inner.indexOf("|");
    const link = (bar >= 0 ? inner.slice(0, bar) : inner).trim();
    if (!link) continue;
    const alias = bar >= 0 ? inner.slice(bar + 1).trim() : "";
    const tail = line.slice(match.index + match[0].length).replace(/^[\s\-—–:：·|]+/, "").trim();
    const label = alias || tail || link;
    const key = link.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ link, label });
  }
  return out;
}

/** 义项标题形如「概念A·尼采 / 概念A-尼采 / 概念A（尼采）」且没写短名时，去掉「<概念标题>+分隔符」前缀，只留「尼采」。 */
export function senseLabel(label: string, conceptTitle?: string): string {
  const title = (conceptTitle || "").trim();
  if (!title || !label.startsWith(title)) return label;
  const rest = label.slice(title.length);
  const match = rest.match(/^[\s·・\-–—:：]+(.+)$/);
  return match ? match[1].trim() : label;
}

/** 从整篇 markdown 里找到第一个 ```lexis senses 块并解析（阅读视图/预览都从这里取）。 */
export function extractSenses(markdown: string): ConceptSense[] {
  const fence = /```lexis[ \t]*\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(markdown)) !== null) {
    if (isSensesSource(match[1])) return parseSensesBlock(match[1]);
  }
  return [];
}

/**
 * 往概念笔记的 ```lexis senses 块追加一条义项；没有该块就新建一个。
 * 若链接已存在则原样返回（不去重插入）。用于「新建义项」命令自动登记。
 */
export function appendSenseToBlock(markdown: string, link: string, label: string): string {
  const entry = `[[${link}]]${label ? ` ${label}` : ""}`;
  const fence = /```lexis[ \t]*\r?\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(markdown)) !== null) {
    if (!isSensesSource(match[1])) continue;
    const existing = parseSensesBlock(match[1]);
    if (existing.some((sense) => sense.link.toLowerCase() === link.toLowerCase())) return markdown;
    const inner = match[1].replace(/\s*$/, "");
    const rebuilt = "```lexis\n" + inner + "\n" + entry + "\n```";
    return markdown.slice(0, match.index) + rebuilt + markdown.slice(match.index + match[0].length);
  }
  const block = "```lexis\nsenses\n" + entry + "\n```";
  return `${markdown.replace(/\s*$/, "")}\n\n${block}\n`;
}
