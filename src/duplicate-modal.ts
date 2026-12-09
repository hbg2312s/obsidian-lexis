"use strict";

import { Modal, type App } from "obsidian";
import type { DuplicateGroup } from "./duplicate-titles";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface DuplicateModalHost {
  app: App;
  t: (key: string, vars?: TranslationVars) => string;
  groups: DuplicateGroup[];
  /** 同一个标题目前实际生效的是哪个文件（索引按词典顺序取第一个）。 */
  effectivePath: (title: string) => string | undefined;
  openFile: (path: string) => void;
}

/** 列同名（含别名撞上标题的情况不在此列）的词条文件，点一行打开它。 */
export class LexisDuplicateModal extends Modal {
  constructor(app: App, private readonly host: DuplicateModalHost) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(this.host.t("duplicates.title"));
    this.modalEl.addClass("lexis-duplicate-modal");
    // 宿主 t 读 this.i18n，直接取引用会丢 this；这里包一层保持绑定。
    const t = (key: string, vars?: TranslationVars): string => this.host.t(key, vars);
    const content = this.contentEl;
    content.empty();
    content.addClass("lexis-duplicate-content");
    if (!this.host.groups.length) {
      content.createDiv({ cls: "lexis-quick-search-empty", text: t("duplicates.empty") });
      return;
    }
    content.createDiv({ cls: "lexis-quick-search-hint", text: t("duplicates.hint") });
    for (const group of this.host.groups) {
      const card = content.createDiv({ cls: "lexis-duplicate-group" });
      const heading = card.createDiv({ cls: "lexis-duplicate-title" });
      heading.createSpan({ text: group.title });
      heading.createSpan({ cls: "lexis-quick-search-badge", text: t("duplicates.count", { count: group.files.length }) });
      const effective = this.host.effectivePath(group.title);
      for (const file of group.files) {
        const row = card.createDiv({ cls: "lexis-duplicate-row" });
        row.setAttribute("role", "button");
        row.createSpan({ cls: "lexis-duplicate-path", text: file.path });
        if (effective && effective === file.path) row.createSpan({ cls: "lexis-quick-search-badge", text: t("duplicates.effective") });
        row.addEventListener("click", () => { this.host.openFile(file.path); });
      }
    }
  }

  onClose(): void {
    this.contentEl.empty();
  }
}