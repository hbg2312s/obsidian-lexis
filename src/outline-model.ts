"use strict";

/**
 * 悬浮卡「预览大纲」的纯数据层：解析标题行尾的 {outline} / {outline: 显示名}，
 * 组装节点、按层级过滤，以及「有标记则只留标记」的渐进规则。
 * 这里不碰 DOM，方便单测；DOM 收集在 src/popover-outline.ts。
 */

/** 只认行尾（允许尾随空格）的标记；正文里偶尔提到的 {outline} 不会被当成标记。 */
const MARKER_AT_END = /\s*\{outline(?:\s*[:：]\s*([^{}]*))?\}\s*$/i;
/** Obsidian 原生块引用 ID 必须留在行尾；切换标记时要保留在它前面。 */
const BLOCK_ID_AT_END = /([ \t]+\^[a-zA-Z0-9-]+)[ \t]*$/;

function splitTrailingBlockId(text: string): { head: string; blockId: string } {
  const value = String(text ?? "");
  const match = BLOCK_ID_AT_END.exec(value);
  if (!match) return { head: value, blockId: "" };
  const head = value.slice(0, match.index);
  return head.trim() ? { head, blockId: match[1] } : { head: value, blockId: "" };
}

export interface OutlineMarker {
  marked: boolean;
  label?: string;
}

export interface OutlineSource {
  level: number;
  text: string;
  /** DOM 里标记已被剥掉时，由调用方把解析结果带进来。 */
  marked?: boolean;
  label?: string;
}

export interface OutlineNode {
  level: number;
  /** 大纲里显示的文字：优先用 {outline: 名} 的名字，否则是剥掉标记后的标题。 */
  text: string;
  marked: boolean;
  /** 在传入的 entries 里的下标；重名标题靠它定位，不能用标题文字当 key。 */
  sourceIndex: number;
}

export interface CollectOutlineOptions {
  minLevel?: number;
  maxLevel?: number;
}

const clampLevel = (value: number, fallback: number): number => {
  const level = Number(value);
  return Number.isFinite(level) ? Math.max(1, Math.min(6, Math.trunc(level))) : fallback;
};

/** 解析标题文本末尾的标记；返回是否带标记与可选显示名。 */
export function parseOutlineMarker(text: string): OutlineMarker {
  const { head } = splitTrailingBlockId(text);
  const match = MARKER_AT_END.exec(head);
  if (!match) return { marked: false };
  const label = (match[1] || "").trim();
  return label ? { marked: true, label } : { marked: true };
}

/** 计算文本末尾标记（含前导空白）占用的字符数，供 DOM 跨节点精确剥离。 */
export function outlineMarkerTailLength(text: string): number {
  const value = String(text ?? "");
  const match = MARKER_AT_END.exec(value);
  return match ? value.length - match.index : 0;
}

/** 去掉标题末尾的标记，其余文字（含行尾 ^block-id）原样保留。 */
export function stripOutlineMarker(text: string): string {
  const value = String(text ?? "");
  const { head, blockId } = splitTrailingBlockId(value);
  const match = MARKER_AT_END.exec(head);
  if (!match) return value;
  return `${head.slice(0, match.index).trimEnd()}${blockId}`;
}

/** 给标题行加上标记；已有标记会先被替换，不会叠加，并保持在 ^block-id 之前。 */
export function setOutlineMarker(line: string, label?: string): string {
  const clean = stripOutlineMarker(line);
  const { head, blockId } = splitTrailingBlockId(clean);
  const name = String(label ?? "").trim();
  return `${head.trimEnd()} {outline${name ? `: ${name}` : ""}}${blockId}`;
}

/** 切换标题行的标记：有就删，没有就加（无显示名的 {outline}）。 */
export function toggleOutlineMarker(line: string): string {
  return parseOutlineMarker(line).marked ? stripOutlineMarker(line) : setOutlineMarker(line);
}

/**
 * 从标题序列里挑出大纲节点。
 * - 只保留 minLevel..maxLevel（默认 H2–H3；H1 是词条标题，已经在卡片头部）。
 * - 渐进规则：候选标题里只要有一个带标记，就只显示带标记的；一个都没有则显示全部。
 * - 顺序沿用传入顺序（即 DOM 顺序），重名标题各自保留。
 */
export function collectOutline(entries: readonly OutlineSource[], options: CollectOutlineOptions = {}): OutlineNode[] {
  const minLevel = clampLevel(options.minLevel ?? 2, 2);
  const maxLevel = clampLevel(options.maxLevel ?? 3, 3);
  const from = Math.min(minLevel, maxLevel);
  const to = Math.max(minLevel, maxLevel);
  const nodes: OutlineNode[] = [];
  for (let sourceIndex = 0; sourceIndex < entries.length; sourceIndex++) {
    const entry = entries[sourceIndex];
    if (!entry || entry.level < from || entry.level > to) continue;
    const marker = entry.marked === undefined
      ? parseOutlineMarker(entry.text)
      : { marked: entry.marked, label: entry.label };
    const text = (marker.label || stripOutlineMarker(entry.text)).trim();
    if (!text) continue;
    nodes.push({ level: entry.level, text, marked: marker.marked, sourceIndex });
  }
  const marked = nodes.filter((node) => node.marked);
  return marked.length ? marked : nodes;
}
