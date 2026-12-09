"use strict";

import { TFile, type App } from "obsidian";
import { senseLabel, type ConceptSense } from "./concept-senses";

type Translate = (key: string, vars?: Record<string, string | number | boolean>) => string;

export interface ConceptTabsOptions {
  app: App;
  /** 标签按钮容器（浮层顶部的一行）。 */
  container: HTMLElement;
  /** 概念笔记路径，用于解析 [[义项]] 相对链接。 */
  sourcePath: string;
  /** 概念笔记本体（点「概览」时重新渲染它）。 */
  conceptFile: TFile;
  conceptTitle: string;
  senses: ConceptSense[];
  t: Translate;
  /** 把某个文件的正文渲染进浮层；返回 false 表示浮层已被替换、放弃后续操作。 */
  renderFile: (file: TFile) => Promise<boolean>;
  /** 设置浮层标题文本。 */
  setTitle: (text: string) => void;
  /** 概览态显示「相关词条/出处/操作」，义项态隐藏。 */
  setChromeVisible: (visible: boolean) => void;
}

/**
 * 在悬浮卡里挂「概览 / 各义项」标签：点标签在同一个浮层内切换整篇正文，点「概览」返回。
 * 仅当概念笔记带 senses 块时挂载；无义项的概念卡完全不受影响。
 */
export function attachConceptTabs(options: ConceptTabsOptions): void {
  const { app, container, sourcePath, conceptFile, conceptTitle, senses, t } = options;
  const items: { key: string; el: HTMLButtonElement }[] = [];
  let activeKey = "__overview__";

  const setActive = (key: string): void => {
    activeKey = key;
    for (const item of items) item.el.classList.toggle("is-active", item.key === key);
  };
  const makeTab = (key: string, label: string, onClick: () => void): void => {
    const button = container.createEl("button", { cls: "lexis-concept-tab", text: label, attr: { type: "button" } });
    button.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); onClick(); });
    items.push({ key, el: button });
  };
  const resolve = (link: string): TFile | null => {
    const target = app.metadataCache.getFirstLinkpathDest(link, sourcePath);
    return target instanceof TFile ? target : null;
  };

  const showOverview = (): void => {
    if (activeKey === "__overview__") return;
    void (async () => {
      if (!(await options.renderFile(conceptFile))) return;
      options.setTitle(conceptTitle);
      options.setChromeVisible(true);
      setActive("__overview__");
    })();
  };
  const showSense = (sense: ConceptSense): void => {
    const target = resolve(sense.link);
    if (!target) return;
    void (async () => {
      if (!(await options.renderFile(target))) return;
      options.setTitle(`${conceptTitle} · ${senseLabel(sense.label, conceptTitle)}`);
      options.setChromeVisible(false);
      setActive(target.path);
    })();
  };

  makeTab("__overview__", t("senses.overview"), showOverview);
  for (const sense of senses) {
    const target = resolve(sense.link);
    if (!target) continue; // 坏链不生成「点了没反应」的标签
    makeTab(target.path, senseLabel(sense.label, conceptTitle), () => showSense(sense));
  }
  if (items.length <= 1) { container.classList.add("lexis-hide"); return; } // 没有任何可用义项时不显示空标签行
  setActive("__overview__");
}
