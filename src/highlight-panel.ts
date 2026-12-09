"use strict";

import { Modal, Notice, type App } from "obsidian";
import type { DictionarySetting, HighlightProfile, LexisSettings } from "./types";
import { enabledKeys, profileMatches, dictionaryKey } from "./highlight-profiles";
import { dictionaryName } from "./dictionary-sources";
import { askSettingsTabName } from "./settings-tab-name-modal";
import { FolderSuggest } from "./folder-suggest";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface HighlightPanelHost {
  app: App;
  settings: LexisSettings;
  t: (key: string, vars?: TranslationVars) => string;
  saveSettings: () => Promise<void>;
  refreshAllViews: () => void;
  statusBar?: { update: () => void } | null;
  highlightProfileList: () => HighlightProfile[];
  setHighlightProfile: (id: string) => Promise<void>;
  captureHighlightProfile: (name: string) => Promise<void>;
}

/** 模式与词典的双栏面板：手机上也能从命令面板一键唤出。 */
export class LexisHighlightPanel extends Modal {
  constructor(app: App, private readonly host: HighlightPanelHost) {
    super(app);
  }

  onOpen(): void {
    this.setTitle(this.host.t("panel.title"));
    this.modalEl.addClass("lexis-panel-modal");
    this.render();
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private dictionaries(): DictionarySetting[] {
    return this.host.settings.dicts || [];
  }

  private enabledKeys(): string[] {
    return enabledKeys(this.dictionaries());
  }

  private activeProfile(): HighlightProfile | null {
    const id = this.host.settings.activeProfileId || "";
    if (!id) return null;
    return this.host.highlightProfileList().find((profile) => profile.id === id) || null;
  }

  private matchesActiveProfile(): boolean {
    const profile = this.activeProfile();
    if (!profile) return true;
    return profileMatches(profile, this.enabledKeys());
  }

  private async commitVisuals(): Promise<void> {
    await this.host.saveSettings();
    this.host.refreshAllViews();
    this.host.statusBar?.update();
  }

  private render(): void {
    // 必须经由包装函数调用：宿主 t 的实现读 this.i18n，直接取引用会丢 this 并抛错。
    const t = (key: string, vars?: TranslationVars): string => this.host.t(key, vars);
    const content = this.contentEl;
    content.empty();
    content.addClass("lexis-panel-content");
    const wrap = content.createDiv({ cls: "lexis-panel" });

    /* ---------- 左栏：模式 ---------- */
    const modes = wrap.createDiv({ cls: "lexis-panel-col" });
    modes.createEl("h4", { text: t("panel.modes") });
    const modeList = modes.createDiv({ cls: "lexis-panel-list" });
    const activeId = this.host.settings.activeProfileId || "";
    const addModeRow = (id: string, name: string, detail: string | null, auto = false) => {
      const row = modeList.createDiv({ cls: `lexis-panel-mode${id === activeId ? " is-active" : ""}` });
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      const label = row.createDiv({ cls: "lexis-panel-mode-label" });
      label.createSpan({ cls: "lexis-panel-mode-name", text: name });
      if (auto) label.createSpan({ cls: "lexis-panel-mode-auto", text: t("panel.autoBadge") });
      if (detail) label.createSpan({ cls: "lexis-panel-mode-detail", text: detail });
      const apply = () => { void (async () => { await this.host.setHighlightProfile(id); this.render(); })(); };
      row.addEventListener("click", apply);
      row.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); apply(); } });
    };
    addModeRow("", t("profile.all"), t("panel.allDetail"));
    for (const profile of this.host.highlightProfileList()) {
      addModeRow(profile.id, profile.name, t("panel.profileDetail", { count: (profile.enabled || []).length }), !!profile.folders?.length);
    }

    const actions = modes.createDiv({ cls: "lexis-panel-actions" });
    const saveButton = actions.createEl("button", { text: t("panel.saveAs"), cls: "mod-cta" });
    saveButton.addEventListener("click", () => { void (async () => {
      const name = await askSettingsTabName(this.host.app, t("panel.saveAs"), "", t("common.save"));
      if (typeof name !== "string" || !name) return;
      await this.host.captureHighlightProfile(name);
      this.render();
    })(); });

    const profile = this.activeProfile();
    if (profile) {
      const dirty = !this.matchesActiveProfile();
      if (dirty) {
        const updateButton = actions.createEl("button", { text: t("panel.update", { name: profile.name }) });
        updateButton.addEventListener("click", () => { void (async () => {
          profile.enabled = this.enabledKeys();
          await this.host.saveSettings();
          this.host.statusBar?.update();
          new Notice(t("panel.updated", { name: profile.name }));
          this.render();
        })(); });
      }
      const deleteButton = actions.createEl("button", { text: t("panel.delete"), cls: "mod-warning" });
      deleteButton.addEventListener("click", () => { void (async () => {
        this.host.settings.highlightProfiles = this.host.highlightProfileList().filter((item) => item.id !== profile.id);
        if (this.host.settings.activeProfileId === profile.id) this.host.settings.activeProfileId = "";
        await this.commitVisuals();
        new Notice(t("panel.deleted", { name: profile.name }));
        this.render();
      })(); });
    }

    if (profile && !this.matchesActiveProfile()) {
      modes.createDiv({ cls: "lexis-panel-note", text: t("panel.dirty", { name: profile.name }) });
    }

    /* ---------- 该模式没覆盖到的词典 ---------- */
    if (profile) {
      const enabled = new Set(profile.enabled || []);
      const missing = this.dictionaries()
        .map((dictionary, index) => ({ dictionary, key: dictionaryKey(dictionary, index) }))
        .filter(({ key }) => !!key && !enabled.has(key));
      if (missing.length) {
        modes.createDiv({ cls: "lexis-panel-note", text: t("panel.missing", { count: missing.length }) });
        const addMissing = modes.createEl("button", { text: t("panel.addMissing") });
        addMissing.addEventListener("click", () => { void (async () => {
          profile.enabled = [...(profile.enabled || []), ...missing.map(({ key }) => key)];
          await this.host.saveSettings();
          this.host.refreshAllViews();
          this.host.statusBar?.update();
          this.render();
        })(); });
      }
    }

    /* ---------- 左栏下部：该模式的自动文件夹 ---------- */
    if (profile) {
      const foldersBox = modes.createDiv({ cls: "lexis-panel-folders" });
      foldersBox.createEl("h5", { text: t("panel.autoFolders") });
      foldersBox.createDiv({ cls: "lexis-panel-note", text: t("panel.autoFoldersHint") });
      const chips = foldersBox.createDiv({ cls: "lexis-tag-editor-chips" });
      const input = foldersBox.createEl("input", { cls: "lexis-panel-folder-input", attr: { type: "text", placeholder: t("collection.folderRulePlaceholder") } });
      const folders = () => (profile.folders || []).slice();
      const commit = (next: string[]) => { void (async () => {
        profile.folders = next;
        await this.host.saveSettings();
        this.host.refreshAllViews();
        this.host.statusBar?.update();
        this.render();
      })(); };
      const renderChips = () => {
        chips.empty();
        for (const folder of profile.folders || []) {
          const chip = chips.createEl("button", { cls: "lexis-tag-editor-chip", attr: { type: "button", title: folder } });
          chip.createSpan({ text: folder.split("/").pop() || folder });
          chip.createSpan({ cls: "lexis-tag-editor-remove", text: "×" });
          chip.addEventListener("click", () => commit(folders().filter((item) => item !== folder)));
        }
      };
      const add = (value: string) => {
        const folder = String(value || "").trim().replace(/^\/+|\/+$/g, "");
        if (!folder || folders().includes(folder)) return;
        commit([...folders(), folder]);
      };
      input.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        add(input.value);
      });
      new FolderSuggest(this.host.app, input, () => this.vaultFolders(), (value) => { add(value); });
      renderChips();
    }

    /* ---------- 右栏：词典 ---------- */
    const dicts = wrap.createDiv({ cls: "lexis-panel-col" });
    dicts.createEl("h4", { text: t("panel.dictionaries") });
    const dictList = dicts.createDiv({ cls: "lexis-panel-list" });
    const dictionaries = this.dictionaries();
    if (!dictionaries.length) {
      dictList.createDiv({ cls: "lexis-panel-note", text: t("panel.noDictionaries") });
    }
    dictionaries.forEach((dictionary, index) => {
      const row = dictList.createDiv({ cls: "lexis-panel-dict" });
      const box = row.createEl("input", { type: "checkbox" });
      box.checked = dictionary.highlight !== false;
      box.addEventListener("change", () => { void (async () => {
        dictionary.highlight = box.checked;
        (this.host as unknown as { syncDictionaryBaseline?: () => void }).syncDictionaryBaseline?.();
        await this.commitVisuals();
        this.render();
      })(); });
      const text = row.createDiv({ cls: "lexis-panel-dict-text" });
      text.createDiv({ cls: "lexis-panel-dict-name", text: dictionaryName(dictionary) || dictionary.folder || t("panel.unnamed") });
      const rule = this.ruleText(dictionary);
      if (rule) text.createDiv({ cls: "lexis-panel-dict-folder", text: rule });
    });

    dicts.createDiv({ cls: "lexis-panel-note", text: t("panel.dictionaryHint") });

    const footer = content.createDiv({ cls: "lexis-panel-footer" });
    const done = footer.createEl("button", { text: t("panel.done"), cls: "mod-cta" });
    done.addEventListener("click", () => this.close());
  }

  private vaultFolders(): string[] {
    return this.host.app.vault.getAllLoadedFiles()
      .filter((file) => "children" in file)
      .map((file) => file.path)
      .filter((path) => path && path !== "/");
  }

  private ruleText(dictionary: DictionarySetting): string {
    const parts: string[] = [];
    if (dictionary.showIn?.length) parts.push(this.host.t("panel.showIn", { folders: dictionary.showIn.join("、") }));
    if (dictionary.hideIn?.length) parts.push(this.host.t("panel.hideIn", { folders: dictionary.hideIn.join("、") }));
    return parts.join(" · ");
  }
}