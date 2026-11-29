"use strict";

import type { HighlightProfile, LexisSettings } from "./types";
import type { LexisStatusBar } from "./status-bar";
import type { App } from "obsidian";
import { Notice, TFile } from "obsidian";
import { LexisHighlightPanel, type HighlightPanelHost } from "./highlight-panel";
import { LexisQuickSearch } from "./quick-search";
import { dictionaryName } from "./dictionary-sources";
import { isIgnoredValue } from "./note-ignore-state";
import { applyProfile, captureProfile, findProfile, nextProfileId, profileForFolder } from "./highlight-profiles";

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

    /** 套用一个模式；传空串表示「全部词典」，即所有词典都恢复高亮。 */
    async setHighlightProfile(id: string): Promise<void> {
      const host = this as unknown as HighlightProfileHost;
      const profile = findProfile(this.highlightProfileList(), id);
      if (id && !profile) return;
      if (profile) applyProfile(profile, host.settings.dicts || []);
      else for (const dictionary of host.settings.dicts || []) dictionary.highlight = true;
      host.settings.activeProfileId = profile ? profile.id : "";
      await host.saveSettings();
      host.refreshAllViews();
      host.statusBar?.update();
    }

    /** 把当前的词典开关拍成新模式并立即启用。 */
    async captureHighlightProfile(name: string): Promise<void> {
      const host = this as unknown as HighlightProfileHost;
      const trimmed = String(name || "").trim();
      if (!trimmed) return;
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
      };
      new LexisQuickSearch(host.app, {
        app: host.app,
        index: host.index,
        t: host.t,
        dictionaryLabel: (entry) => {
          const row = host.dictSettingForFile(entry.file);
          return row ? dictionaryName(row) : "";
        },
        openEntry: (entry) => {
          if (entry.inline) void host.openInlineEntry(entry, false);
          else void host.app.workspace.getLeaf(false).openFile(entry.file);
        },
      }).open();
    }
  }

  const { constructor: _constructor, ...descriptors } = Object.getOwnPropertyDescriptors(HighlightProfileMethods.prototype);
  return descriptors;
}

export { createHighlightProfileRuntime };
export type { HighlightProfileHost };