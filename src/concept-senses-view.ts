"use strict";

import { TFile, type App } from "obsidian";
import { parseSensesBlock, senseLabel, type ConceptSense } from "./concept-senses";

type Translate = (key: string, vars?: Record<string, string | number | boolean>) => string;

export interface ConceptSensesViewOptions {
  app: App;
  el: HTMLElement;
  sourcePath: string;
  source: string;
  conceptTitle: string;
  t: Translate;
}

export interface SenseCardListOptions {
  senses: ConceptSense[];
  sourcePath: string;
  conceptTitle: string;
  t: Translate;
  /** 覆盖默认的「打开义项笔记」，例如悬浮卡里改为切换到对应标签页。 */
  onOpen?: (sense: ConceptSense) => void;
}

/** 把一组义项渲染成可点开的卡片（含摘要），阅读视图与悬浮卡概览共用。 */
export async function renderSenseCardList(app: App, container: HTMLElement, { senses, sourcePath, conceptTitle, t, onOpen }: SenseCardListOptions): Promise<void> {
  container.addClass("lexis-senses-list");
  for (const sense of senses) {
    const target = app.metadataCache.getFirstLinkpathDest(sense.link, sourcePath);
    if (!(target instanceof TFile)) {
      const missing = container.createDiv({ cls: "lexis-sense-card is-missing", text: t("senses.missing", { link: sense.link }) });
      missing.setAttribute("aria-disabled", "true");
      continue;
    }
    const card = container.createDiv({ cls: "lexis-sense-card" });
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "link");
    const head = card.createDiv({ cls: "lexis-sense-head" });
    head.createSpan({ cls: "lexis-sense-label", text: senseLabel(sense.label, conceptTitle) });
    head.createSpan({ cls: "lexis-sense-read", text: t("senses.read") });
    const gist = card.createDiv({ cls: "lexis-sense-gist" });
    gist.setText(await senseGist(app, target));
    const open = () => { if (onOpen) onOpen(sense); else void app.workspace.openLinkText(sense.link, sourcePath, true); };
    card.addEventListener("click", open);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); }
    });
    if (!container.isConnected) return;
  }
}

/** 阅读视图：把概念笔记里的 ```lexis senses 块渲染成一列可点开的义项卡片。 */
export async function renderConceptSenses({ app, el, sourcePath, source, conceptTitle, t }: ConceptSensesViewOptions): Promise<void> {
  const senses = parseSensesBlock(source);
  if (!senses.length) return;
  el.addClass("lexis-senses");
  el.createDiv({ cls: "lexis-section-title", text: t("senses.title") });
  await renderSenseCardList(app, el.createDiv(), { senses, sourcePath, conceptTitle, t });
}

/** 取义项正文首个非标题、非代码、非 frontmatter 的段落，压成一行摘要。 */
async function senseGist(app: App, file: TFile): Promise<string> {
  let raw = "";
  try { raw = await app.vault.cachedRead(file); } catch { return ""; }
  const body = raw.replace(/^---\n[\s\S]*?\n---\n?/, "").replace(/```[\s\S]*?```/g, "");
  for (const block of body.split(/\n{2,}/)) {
    const text = block.split(/\r?\n/).filter((line) => !/^\s*#{1,6}\s/.test(line)).join(" ").trim();
    if (text) return text.length > 90 ? `${text.slice(0, 90)}…` : text;
  }
  return "";
}
