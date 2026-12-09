"use strict";

import { Modal, prepareFuzzySearch, type App } from "obsidian";
import type { LexisEntry } from "./types";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

interface QuickSearchHost {
  app: App;
  index: Map<string, LexisEntry>;
  t: (key: string, vars?: TranslationVars) => string;
  dictionaryLabel: (entry: LexisEntry) => string;
  openEntry: (entry: LexisEntry) => void;
  /** 可选：返回该词条笔记的义项数（概念义项），用于在结果里显示「×N」。 */
  senseCount?: (file: import("obsidian").TFile) => Promise<number>;
}

interface Row {
  entry: LexisEntry;
  title: string;
  aliases: string[];
  dictionary: string;
  archived: boolean;
  haystack: string[];
  /** 概念义项数量（异步补齐；0/undefined 表示不是概念或不显示）。 */
  senses?: number;
}

const MAX_RESULTS = 40;

function buildRows(host: QuickSearchHost): Row[] {
  const rows = new Map<string, Row>();
  for (const entry of host.index.values()) {
    const id = entry.inline ? `${entry.file.path}#${entry.display}` : entry.file.path;
    const existing = rows.get(id);
    if (existing) {
      if (entry.isAlias) existing.aliases.push(entry.display);
      else { existing.title = entry.display; existing.haystack.unshift(entry.display); }
      continue;
    }
    rows.set(id, {
      entry,
      title: entry.display,
      aliases: entry.isAlias ? [entry.display] : [],
      dictionary: host.dictionaryLabel(entry),
      archived: !!entry.archived,
      haystack: [entry.display, ...(entry.aliases || [])],
    });
  }
  return [...rows.values()];
}

/** 命令面板唤出的词条搜索：模糊匹配标题与别名，回车打开。 */
export class LexisQuickSearch extends Modal {
  private rows: Row[] = [];
  private filtered: Row[] = [];
  private cursor = 0;
  private listEl!: HTMLElement;
  private inputEl!: HTMLInputElement;
  private senseCounts = new Map<string, number>();
  private sensePending = new Set<string>();

  constructor(app: App, private readonly host: QuickSearchHost) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(this.host.t("quickSearch.title"));
    this.modalEl.addClass("lexis-quick-search-modal");
    this.rows = buildRows(this.host);
    // 宿主 t 读 this.i18n，直接取引用会丢 this；这里包一层保持绑定。
    const t = (key: string, vars?: Record<string, string | number | boolean | null | undefined>): string => this.host.t(key, vars);
    const content = this.contentEl;
    content.empty();
    content.addClass("lexis-quick-search-content");
    this.inputEl = content.createEl("input", { cls: "lexis-quick-search-input", attr: { type: "text", placeholder: t("quickSearch.placeholder"), spellcheck: "false" } });
    this.listEl = content.createDiv({ cls: "lexis-quick-search-list" });
    content.createDiv({ cls: "lexis-quick-search-hint", text: t("quickSearch.hint") });

    this.inputEl.addEventListener("input", () => { this.cursor = 0; this.refresh(); });
    this.inputEl.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); this.move(1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); this.move(-1); }
      else if (event.key === "Enter") { event.preventDefault(); this.choose(this.filtered[this.cursor]); }
    });
    this.refresh();
    window.setTimeout(() => this.inputEl.focus(), 0);
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private move(delta: number): void {
    if (!this.filtered.length) return;
    this.cursor = (this.cursor + delta + this.filtered.length) % this.filtered.length;
    this.markActive();
  }

  private markActive(): void {
    const rows = this.listEl.querySelectorAll<HTMLElement>(".lexis-quick-search-row");
    rows.forEach((element, index) => element.toggleClass("is-active", index === this.cursor));
  }

  private choose(row: Row | undefined): void {
    if (!row) return;
    this.host.openEntry(row.entry);
    this.close();
  }

  private refresh(): void {
    const query = this.inputEl.value.trim();
    if (!query) {
      this.filtered = [...this.rows].sort((a, b) => a.title.localeCompare(b.title)).slice(0, MAX_RESULTS);
      this.renderList();
      return;
    }
    const match = prepareFuzzySearch(query);
    if (!match) { this.filtered = []; this.renderList(); return; }
    const scored: Array<{ row: Row; score: number }> = [];
    for (const row of this.rows) {
      let best = -Infinity;
      for (const text of row.haystack) {
        const result = match(text);
        if (result && result.score > best) best = result.score;
      }
      if (Number.isFinite(best)) scored.push({ row, score: best });
    }
    scored.sort((a, b) => b.score - a.score || a.row.title.localeCompare(b.row.title));
    this.filtered = scored.slice(0, MAX_RESULTS).map((item) => item.row);
    this.renderList();
  }

  private renderSenseBadge(parent: HTMLElement, count: number): void {
    if (count <= 0) return;
    let badge = parent.querySelector<HTMLElement>(".lexis-quick-search-senses");
    if (!badge) badge = parent.createSpan({ cls: "lexis-quick-search-senses" });
    badge.setText(`×${count}`);
  }

  /** 概念义项数「×N」按文件懒计算并缓存；结果回来后只更新仍连在页面上的行。 */
  private applySenseBadge(row: Row, parent: HTMLElement): void {
    const file = row.entry.file;
    if (!this.host.senseCount || row.entry.inline || !file) return;
    const path = file.path;
    const known = this.senseCounts.get(path);
    if (known !== undefined) { this.renderSenseBadge(parent, known); return; }
    if (this.sensePending.has(path)) return;
    this.sensePending.add(path);
    void this.host.senseCount(file).then((count) => {
      this.sensePending.delete(path);
      this.senseCounts.set(path, count);
      if (count > 0 && parent.isConnected) this.renderSenseBadge(parent, count);
    }).catch(() => { this.sensePending.delete(path); });
  }

  private renderList(): void {
    const t = (key: string, vars?: Record<string, string | number | boolean | null | undefined>): string => this.host.t(key, vars);
    const list = this.listEl;
    list.empty();
    if (!this.rows.length) {
      list.createDiv({ cls: "lexis-quick-search-empty", text: t("quickSearch.noIndex") });
      return;
    }
    if (!this.filtered.length) {
      list.createDiv({ cls: "lexis-quick-search-empty", text: t("quickSearch.empty") });
      return;
    }
    if (this.cursor >= this.filtered.length) this.cursor = 0;
    this.filtered.forEach((row, index) => {
      const item = list.createDiv({ cls: `lexis-quick-search-row${index === this.cursor ? " is-active" : ""}` });
      item.setAttribute("role", "button");
      if (row.entry.file) item.dataset.path = row.entry.file.path;
      const main = item.createDiv({ cls: "lexis-quick-search-main" });
      main.createSpan({ cls: "lexis-quick-search-title", text: row.title });
      if (row.aliases.length) main.createSpan({ cls: "lexis-quick-search-alias", text: `+${row.aliases.length}` , attr: { title: row.aliases.join(" / ") } });
      if (row.archived) main.createSpan({ cls: "lexis-quick-search-badge", text: t("quickSearch.archived") });
      this.applySenseBadge(row, main);
      if (row.dictionary) item.createSpan({ cls: "lexis-quick-search-dict", text: row.dictionary });
      item.addEventListener("mousedown", (event) => { event.preventDefault(); this.choose(row); });
      item.addEventListener("mouseenter", () => { this.cursor = index; this.markActive(); });
    });
  }

  /** 供设置/命令里判断当前是否可用。 */
  static hasEntries(host: QuickSearchHost): boolean {
    return host.index.size > 0;
  }
}