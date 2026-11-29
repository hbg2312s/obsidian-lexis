"use strict";

import type { Command } from "obsidian";
import { toggleNoteIgnoreCommand, type NoteIgnoreHost } from "./note-ignore-command";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface CustomCommandHost extends NoteIgnoreHost {
  t: (key: string, vars?: TranslationVars) => string;
  openHighlightPanel?: () => void;
  openQuickSearch?: () => void;
  openDuplicateTitles?: () => void;
  writeHighlightDiagnostics?: () => Promise<string>;
}

/** 自定义分支新增的命令集中在这里注册，main.ts 只留一行。 */
export function customCommands(host: CustomCommandHost): Command[] {
  return [
    { id: "open-highlight-panel", name: host.t("command.panel"), callback: () => { host.openHighlightPanel?.(); } },
    { id: "quick-search", name: host.t("command.quickSearch"), callback: () => { host.openQuickSearch?.(); } },
    { id: "duplicate-titles", name: host.t("command.duplicates"), callback: () => { host.openDuplicateTitles?.(); } },
    { id: "write-diagnostics", name: "Lexis: 写入运行时诊断（排查用）", callback: () => { void host.writeHighlightDiagnostics?.(); } },
    toggleNoteIgnoreCommand(host),
  ];
}