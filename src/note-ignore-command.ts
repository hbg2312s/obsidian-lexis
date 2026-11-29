"use strict";

import { Notice, type App, type Command } from "obsidian";
import { isIgnoredValue } from "./note-ignore-state";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface NoteIgnoreHost {
  app: App;
  t: (key: string, vars?: TranslationVars) => string;
  refreshAllViews: () => void;
}

/** 给当前笔记写/删 frontmatter 的 lexis-ignore，重开、同步、手机上都保持。 */
export function toggleNoteIgnoreCommand(host: NoteIgnoreHost): Command {
  return {
    id: "toggle-note-ignore",
    name: host.t("command.toggleIgnore"),
    checkCallback: (checking) => {
      const file = host.app.workspace.getActiveFile();
      if (!file || file.extension !== "md") return false;
      if (checking) return true;
      void (async () => {
        const frontmatter = (host.app.metadataCache.getFileCache(file)?.frontmatter || {}) as Record<string, unknown>;
        const ignored = isIgnoredValue(frontmatter["lexis-ignore"]);
        await host.app.fileManager.processFrontMatter(file, (data: Record<string, unknown>) => {
          if (ignored) delete data["lexis-ignore"];
          else data["lexis-ignore"] = true;
        });
        host.refreshAllViews();
        new Notice(host.t(ignored ? "notice.ignoreOff" : "notice.ignoreOn", { name: file.basename }));
      })();
      return true;
    },
  };
}