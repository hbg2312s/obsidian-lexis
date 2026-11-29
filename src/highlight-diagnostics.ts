"use strict";

import type { App } from "obsidian";
import type { DictionarySetting, HighlightProfile, LexisSettings, LexisStats } from "./types";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

interface DiagnosticsHost {
  app: App;
  settings: LexisSettings;
  stats: LexisStats;
  index: Map<string, unknown>;
  _pattern: string | null;
  liveAvailable: boolean;
  _timings: Record<string, number>;
  manifest: { version: string };
  parseFolders: (text: string) => string[];
  highlightAllowedAt: (path?: string | null) => boolean;
  t: (key: string, vars?: TranslationVars) => string;
}

/**
 * 只在排查问题时使用的能力：把运行时状态写成 <dataFolder>/diagnostics.json。
 * 不参与高亮逻辑，也不联网。
 */
function createHighlightDiagnostics(): PropertyDescriptorMap {
  class Diagnostics {
    async writeHighlightDiagnostics(): Promise<string> {
      const host = this as unknown as DiagnosticsHost;
      const settings = host.settings;
      const pattern = host._pattern;
      const regex = pattern ? new RegExp(pattern, "gi") : null;
      const notes: Array<{ path: string; allowed: boolean; matches: number }> = [];
      for (const file of host.app.vault.getMarkdownFiles()) {
        if (file.stat.size > 2 * 1024 * 1024) continue;
        let matches = 0;
        try {
          const text = await host.app.vault.cachedRead(file);
          if (regex) {
            regex.lastIndex = 0;
            matches = text.match(regex)?.length || 0;
          }
        } catch { /* unreadable files are reported as zero matches */ }
        notes.push({ path: file.path, allowed: host.highlightAllowedAt(file.path), matches });
      }
      const payload = {
        generatedAt: new Date().toISOString(),
        version: host.manifest?.version || "",
        highlight: {
          enableHighlight: settings.enableHighlight,
          highlightMode: settings.highlightMode,
          enableLivePreview: settings.enableLivePreview,
          liveAvailable: host.liveAvailable,
          highlightStyle: settings.highlightStyle,
          highlightOpacity: settings.highlightOpacity,
        },
        index: {
          entries: host.stats?.words ?? 0,
          aliases: host.stats?.aliases ?? 0,
          inline: host.stats?.inlineEntries ?? 0,
          due: host.stats?.due ?? 0,
          indexSize: host.index.size,
          patternLength: pattern ? pattern.length : 0,
        },
        scoping: {
          highlightOnlyFolders: settings.highlightOnlyFolders,
          parsedFolders: host.parseFolders(String(settings.highlightOnlyFolders || "")),
          activeProfileId: settings.activeProfileId,
          profiles: (settings.highlightProfiles || []) as HighlightProfile[],
        },
        dictionaries: (settings.dicts || []).map((dictionary: DictionarySetting) => ({
          id: dictionary.id,
          name: dictionary.name,
          folder: dictionary.folder,
          highlight: dictionary.highlight,
          showIn: dictionary.showIn || [],
          hideIn: dictionary.hideIn || [],
        })),
        notes: notes.filter((note) => note.matches > 0 || !note.allowed),
        notesScanned: notes.length,
        timings: host._timings || {},
      };
      const folder = String(settings.dataFolder || "Lexis-data").replace(/^\/+|\/+$/g, "") || "Lexis-data";
      const path = `${folder}/diagnostics.json`;
      await host.app.vault.adapter.write(path, JSON.stringify(payload, null, 2));
      return path;
    }
  }
  const { constructor: _constructor, ...descriptors } = Object.getOwnPropertyDescriptors(Diagnostics.prototype);
  return descriptors;
}

export { createHighlightDiagnostics };