"use strict";

import type { App, Command } from "obsidian";
import { askSettingsTabName } from "./settings-tab-name-modal";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface HighlightProfileCommandHost {
  app: App;
  t: (key: string, vars?: TranslationVars) => string;
  cycleHighlightProfile: () => Promise<void>;
  captureHighlightProfile: (name: string) => Promise<void>;
}

/** 命令面板入口：键盘党不必去点状态栏。 */
export function highlightProfileCommands(host: HighlightProfileCommandHost): Command[] {
  return [
    {
      id: "cycle-highlight-profile",
      name: host.t("command.profileNext"),
      callback: () => { void host.cycleHighlightProfile(); },
    },
    {
      id: "save-highlight-profile",
      name: host.t("command.profileSave"),
      callback: () => {
        void (async () => {
          const name = await askSettingsTabName(host.app, host.t("command.profileSave"), "", host.t("common.save"));
          if (typeof name === "string" && name) await host.captureHighlightProfile(name);
        })();
      },
    },
  ];
}