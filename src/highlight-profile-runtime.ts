"use strict";

import type { HighlightProfile, LexisSettings } from "./types";
import type { LexisStatusBar } from "./status-bar";
import type { App } from "obsidian";
import { Menu, Notice } from "obsidian";
import { askSettingsTabName } from "./settings-tab-name-modal";
import { DEFAULT_PROFILE_ID, applyProfile, captureProfile, findProfile, nextProfileId } from "./highlight-profiles";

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

    /** 状态栏/菜单显示用的当前模式名。 */
    highlightProfileName(): string {
      const host = this as unknown as HighlightProfileHost;
      return this.activeHighlightProfile()?.name || host.t("profile.all");
    }

    /** 第一次保存模式时，把当前开关状态存成「默认」，方便随时切回去。 */
    ensureDefaultHighlightProfile(): void {
      const host = this as unknown as HighlightProfileHost;
      if (this.highlightProfileList().length) return;
      const dictionaries = host.settings.dicts || [];
      if (!dictionaries.length) return;
      host.settings.highlightProfiles = [captureProfile(dictionaries, DEFAULT_PROFILE_ID, host.t("profile.default"))];
      host.settings.activeProfileId = DEFAULT_PROFILE_ID;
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
      this.ensureDefaultHighlightProfile();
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

    /** 状态栏上的模式按钮：列出现有模式、直接切到「全部词典」、或把当前开关存成新模式。 */
    showHighlightProfileMenu(event: MouseEvent): void {
      const host = this as unknown as HighlightProfileHost;
      const active = host.settings.activeProfileId || "";
      const menu = new Menu();
      menu.addItem((item) => item
        .setTitle(host.t("profile.all"))
        .setChecked(active === "")
        .onClick(() => { void this.setHighlightProfile(""); }));
      for (const profile of this.highlightProfileList()) {
        menu.addItem((item) => item
          .setTitle(profile.name)
          .setChecked(active === profile.id)
          .onClick(() => { void this.setHighlightProfile(profile.id); }));
      }
      menu.addSeparator();
      menu.addItem((item) => item
        .setTitle(host.t("profile.save"))
        .setIcon("plus")
        .onClick(() => {
          void (async () => {
            const name = await askSettingsTabName(host.app, host.t("profile.save"), "", host.t("common.save"));
            if (typeof name === "string" && name) await this.captureHighlightProfile(name);
          })();
        }));
      menu.showAtMouseEvent(event);
    }

    /** 文件夹白名单；留空表示全库都高亮。 */
    highlightAllowedAt(path?: string | null): boolean {
      const host = this as unknown as HighlightProfileHost;
      const folders = host.parseFolders(String(host.settings.highlightOnlyFolders || ""));
      if (!folders.length) return true;
      if (!path) return true;
      const normalized = String(path).replace(/\\/g, "/");
      return folders.some((folder) => normalized === folder || normalized.startsWith(`${folder}/`));
    }
  }

  const { constructor: _constructor, ...descriptors } = Object.getOwnPropertyDescriptors(HighlightProfileMethods.prototype);
  return descriptors;
}

export { createHighlightProfileRuntime };
export type { HighlightProfileHost };