"use strict";

import type { App, Command, EventRef, MarkdownPostProcessorContext } from "obsidian";
import { toggleNoteIgnoreCommand, type NoteIgnoreHost } from "./note-ignore-command";
import { registerOutlineEditorMenu, toggleOutlineHeadingCommand } from "./outline-command";
import { newConceptSenseCommand } from "./concept-sense-command";
import { registerConceptBacklink } from "./concept-backlink";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;

export interface CustomCommandHost extends NoteIgnoreHost {
  app: App;
  registerEvent?: (ref: EventRef) => void;
  registerMarkdownPostProcessor?: (processor: (el: HTMLElement, ctx: MarkdownPostProcessorContext) => void | Promise<void>) => void;
  t: (key: string, vars?: TranslationVars) => string;
  openHighlightPanel?: () => void;
  openQuickSearch?: () => void;
  openDuplicateTitles?: () => void;
  writeHighlightDiagnostics?: () => Promise<string>;
  toggleOutlineHeading?: () => boolean;
}

/** 自定义分支新增的命令集中在这里注册，main.ts 只留一行。 */
export function customCommands(host: CustomCommandHost): Command[] {
  registerOutlineEditorMenu(host);
  registerConceptBacklink(host);
  return [
    { id: "open-highlight-panel", name: host.t("command.panel"), callback: () => { host.openHighlightPanel?.(); } },
    { id: "quick-search", name: host.t("command.quickSearch"), callback: () => { host.openQuickSearch?.(); } },
    { id: "duplicate-titles", name: host.t("command.duplicates"), callback: () => { host.openDuplicateTitles?.(); } },
    { id: "write-diagnostics", name: "Lexis: 写入运行时诊断（排查用）", callback: () => { void host.writeHighlightDiagnostics?.(); } },
    newConceptSenseCommand(host),
    toggleOutlineHeadingCommand(host),
    toggleNoteIgnoreCommand(host),
  ];
}
