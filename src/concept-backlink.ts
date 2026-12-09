"use strict";

import { TFile, type App, type MarkdownPostProcessorContext } from "obsidian";
import { extractSenses } from "./concept-senses";

type Translate = (key: string, vars?: Record<string, string | number | boolean>) => string;

export interface ConceptBacklinkHost {
  app: App;
  t: Translate;
  registerMarkdownPostProcessor?: (
    processor: (el: HTMLElement, ctx: MarkdownPostProcessorContext) => void | Promise<void>,
  ) => void;
}

const SENSE_SEPARATORS = /[·・\-–—:：]/;

/**
 * 从义项笔记反推所属概念：义项标题形如「概念A·尼采」，取分隔符前的部分找同名概念笔记，
 * 再读该概念正文、用 senses 块核对它确实登记了这篇义项。找不到返回 null。
 * 注意：senses 块里的 [[链接]] 在代码块内，Obsidian 的 resolvedLinks 不统计，故必须读正文核对。
 */
export async function findParentConcept(app: App, file: TFile): Promise<TFile | null> {
  const base = file.basename;
  const prefix = base.split(SENSE_SEPARATORS)[0].trim();
  if (!prefix || prefix === base) return null;
  const candidate = app.metadataCache.getFirstLinkpathDest(prefix, file.path);
  if (!(candidate instanceof TFile) || candidate.path === file.path) return null;
  let raw = "";
  try { raw = await app.vault.cachedRead(candidate); } catch { return null; }
  for (const sense of extractSenses(raw)) {
    const target = app.metadataCache.getFirstLinkpathDest(sense.link, candidate.path);
    if (target instanceof TFile && target.path === file.path) return candidate;
  }
  return null;
}

/** 在阅读视图里给义项笔记顶部加一条「属于概念：xxx」的可点返回条。 */
export function registerConceptBacklink(host: ConceptBacklinkHost): void {
  if (typeof host.registerMarkdownPostProcessor !== "function") return;
  host.registerMarkdownPostProcessor(async (el, ctx) => {
    // 悬浮卡内部的渲染不重复加（那里用标签返回即可）。
    if (el.closest(".lexis-popover, .lexis-senses")) return;
    const sizer = el.closest<HTMLElement>(".markdown-preview-sizer") || el;
    if (sizer.querySelector(".lexis-sense-backlink")) return;
    const file = host.app.vault.getAbstractFileByPath(ctx.sourcePath);
    if (!(file instanceof TFile)) return;
    let parent: TFile | null = null;
    try { parent = await findParentConcept(host.app, file); } catch { return; }
    if (!parent) return;
    if (sizer.querySelector(".lexis-sense-backlink")) return; // 并发首个之外的兜底去重
    const bar = el.createDiv({ cls: "lexis-sense-backlink" });
    el.prepend(bar);
    bar.createSpan({ cls: "lexis-sense-backlink-label", text: host.t("senses.belongsTo") });
    const link = bar.createSpan({ cls: "lexis-sense-backlink-target", text: parent.basename });
    link.setAttribute("role", "link");
    link.setAttribute("tabindex", "0");
    const parentName = parent.basename;
    const open = () => { void host.app.workspace.openLinkText(parentName, ctx.sourcePath, false); };
    link.addEventListener("click", open);
    link.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
  });
}
