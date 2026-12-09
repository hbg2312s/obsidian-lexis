"use strict";

import type { HighlightProfile, LexisSettings } from "./types";
import type { LexisStatusBar } from "./status-bar";
import type { App } from "obsidian";
import { Notice, TFile } from "obsidian";
import { LexisHighlightPanel, type HighlightPanelHost } from "./highlight-panel";
import { LexisQuickSearch } from "./quick-search";
import { LexisDuplicateModal } from "./duplicate-modal";
import { groupDuplicateTitles } from "./duplicate-titles";
import { dictionaryName } from "./dictionary-sources";
import { isIgnoredValue } from "./note-ignore-state";
import { applyProfile, captureProfile, enabledKeys, findProfile, nextProfileId, profileForFolder } from "./highlight-profiles";
import { outlineHeadingAt } from "./outline-command";
import { toggleOutlineMarker } from "./outline-model";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

interface HighlightProfileHost {
  app: App;
  settings: LexisSettings;
  statusBar?: LexisStatusBar | null;
  t: (key: string, vars?: TranslationVars) => string;
  parseFolders: (text: string) => string[];
  refreshAllViews: () => void;
  saveSettings: () => Promise<void>;
}

function createHighlightProfileRuntime(): PropertyDescriptorMap {
  class HighlightProfileMethods {
    declare settings: LexisSettings;
    declare statusBar?: LexisStatusBar | null;
    declare t: (key: string, vars?: TranslationVars) => string;
    declare parseFolders: (text: string) => string[];
    declare refreshAllViews: () => void;
    declare saveSettings: () => Promise<void>;

    highlightProfileList(): HighlightProfile[] {
      const host = this as unknown as HighlightProfileHost;
      return Array.isArray(host.settings.highlightProfiles) ? host.settings.highlightProfiles : [];
    }

    activeHighlightProfile(): HighlightProfile | null {
      const host = this as unknown as HighlightProfileHost;
      return findProfile(this.highlightProfileList(), host.settings.activeProfileId || "");
    }

    /** 状态栏/菜单显示用的当前模式名：文件夹自动模式优先。 */
    highlightProfileName(): string {
      const host = this as unknown as HighlightProfileHost;
      const path = host.app.workspace.getActiveFile()?.path || "";
      const folderProfile = profileForFolder(this.highlightProfileList(), path);
      if (folderProfile) return host.t("profile.autoName", { name: folderProfile.name });
      return this.activeHighlightProfile()?.name || host.t("profile.all");
    }

    /** 套用一个模式；传空串表示「不套用模式」，按首次记录的各词典开关还原。 */
    async setHighlightProfile(id: string): Promise<void> {
      const host = this as unknown as HighlightProfileHost;
      const profile = findProfile(this.highlightProfileList(), id);
      if (id && !profile) return;
      const dictionaries = host.settings.dicts || [];
      if (!Array.isArray(host.settings.dictionaryBaseline)) host.settings.dictionaryBaseline = enabledKeys(dictionaries);
      if (profile) applyProfile(profile, dictionaries);
      else applyProfile({ id: "", name: "", enabled: host.settings.dictionaryBaseline || [] }, dictionaries);
      host.settings.activeProfileId = profile ? profile.id : "";
      await host.saveSettings();
      host.refreshAllViews();
      host.statusBar?.update();
    }

    /** 不套用模式时改了词典开关，就把基准同步成当前状态。 */
    syncDictionaryBaseline(): void {
      const host = this as unknown as HighlightProfileHost;
      if ((host.settings.activeProfileId || "") !== "") return;
      host.settings.dictionaryBaseline = enabledKeys(host.settings.dicts || []);
    }

    /** 把当前的词典开关拍成新模式并立即启用。 */
    async captureHighlightProfile(name: string): Promise<void> {
      const host = this as unknown as HighlightProfileHost;
      const trimmed = String(name || "").trim();
      if (!trimmed) return;
      if (!Array.isArray(host.settings.dictionaryBaseline)) host.settings.dictionaryBaseline = enabledKeys(host.settings.dicts || []);
      const profile = captureProfile(host.settings.dicts || [], `profile-${Date.now().toString(36)}`, trimmed);
      host.settings.highlightProfiles = [...this.highlightProfileList(), profile];
      host.settings.activeProfileId = profile.id;
      await host.saveSettings();
      host.statusBar?.update();
    }

    async cycleHighlightProfile(): Promise<void> {
      const host = this as unknown as HighlightProfileHost;
      await this.setHighlightProfile(nextProfileId(this.highlightProfileList(), host.settings.activeProfileId || ""));
      new Notice(host.t("profile.switched", { name: this.highlightProfileName() }));
    }

    /** 状态栏按钮 / 命令面板入口：打开模式与词典的双栏面板。 */
    openHighlightPanel(): void {
      const host = this as unknown as HighlightPanelHost;
      new LexisHighlightPanel(host.app, host).open();
    }

    /** 命令面板 / 编辑器右键：切换光标所在标题行的 {outline} 标记。 */
    toggleOutlineHeading(): boolean {
      const host = this as unknown as HighlightProfileHost;
      const editor = host.app.workspace.activeEditor?.editor;
      const target = editor ? outlineHeadingAt(editor) : null;
      if (!editor || !target) return false;
      const next = toggleOutlineMarker(target.text);
      if (next === target.text) return false;
      editor.replaceRange(next, { line: target.line, ch: 0 }, { line: target.line, ch: target.text.length });
      return true;
    }

    /** 笔记自己在 frontmatter 里写了 lexis-ignore: true 时，整篇不参与高亮。 */
    highlightIgnoredNote(path?: string | null): boolean {
      if (!path) return false;
      const host = this as unknown as HighlightProfileHost;
      const file = host.app.vault.getAbstractFileByPath(path);
      if (!(file instanceof TFile)) return false;
      const frontmatter = (host.app.metadataCache.getFileCache(file)?.frontmatter || {}) as Record<string, unknown>;
      return isIgnoredValue(frontmatter["lexis-ignore"]);
    }

    /** 文件夹白名单；留空表示全库都高亮。 */
    highlightAllowedAt(path?: string | null): boolean {
      const host = this as unknown as HighlightProfileHost;
      if (path && this.highlightIgnoredNote(path)) return false;
      const folders = host.parseFolders(String(host.settings.highlightOnlyFolders || ""));
      if (!folders.length) return true;
      if (!path) return true;
      const normalized = String(path).replace(/\\/g, "/");
      return folders.some((folder) => normalized === folder || normalized.startsWith(`${folder}/`));
    }

    /** 命令面板入口：模糊搜索词条，回车打开。 */
    openQuickSearch(): void {
      const host = this as unknown as HighlightProfileHost & {
        index: Map<string, import("./types").LexisEntry>;
        dictSettingForFile: (file: TFile | null | undefined) => import("./types").DictionarySetting | null;
        openInlineEntry: (entry: import("./types").LexisEntry, newTab: boolean) => Promise<void>;
        conceptSensesFor: (file: TFile) => Promise<Array<unknown>>;
      };
      new LexisQuickSearch(host.app, {
        app: host.app,
        index: host.index,
        t: (key, vars) => host.t(key, vars),
        dictionaryLabel: (entry) => {
          const row = host.dictSettingForFile(entry.file);
          return row ? dictionaryName(row) : "";
        },
        openEntry: (entry) => {
          if (entry.inline) void host.openInlineEntry(entry, false);
          else void host.app.workspace.getLeaf(false).openFile(entry.file);
        },
        senseCount: (file) => host.conceptSensesFor(file).then((list) => list.length),
      }).open();
    }

    /** 列出同名（跨词典）的词条文件，标出目前实际生效的那个。 */
    openDuplicateTitles(): void {
      const host = this as unknown as HighlightProfileHost & {
        dictionaryScopes: () => { files: Array<{ path: string; basename: string }>; byFile: Map<string, unknown> };
        index: Map<string, import("./types").LexisEntry>;
      };
      const scopes = host.dictionaryScopes();
      const files = scopes.files
        .filter((file) => scopes.byFile.has(file.path))
        .map((file) => ({ path: file.path, basename: file.basename }));
      new LexisDuplicateModal(host.app, {
        app: host.app,
        t: (key, vars) => host.t(key, vars),
        groups: groupDuplicateTitles(files),
        effectivePath: (title) => host.index.get(title.toLowerCase())?.file?.path,
        openFile: (path) => {
          const file = host.app.vault.getAbstractFileByPath(path);
          if (file instanceof TFile) void host.app.workspace.getLeaf(false).openFile(file);
        },
      }).open();
    }
  }

  const { constructor: _constructor, ...descriptors } = Object.getOwnPropertyDescriptors(HighlightProfileMethods.prototype);
  return descriptors;
}

export { createHighlightProfileRuntime };
export type { HighlightProfileHost };