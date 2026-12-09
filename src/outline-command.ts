"use strict";

import type { App, Command, Editor, EventRef } from "obsidian";

type TranslationVars = Record<string, string | number | boolean | null | undefined>;
type Translate = (key: string, vars?: TranslationVars) => string;

/** 命令和右键菜单共用的一小块宿主能力；插件实例天然满足。 */
export interface OutlineCommandHost {
  app: App;
  t: Translate;
  registerEvent?: (ref: EventRef) => void;
  toggleOutlineHeading?: () => boolean;
}

const HEADING_LINE = /^#{1,6}[ \t]+\S/;

/** 光标所在行是标题时返回它；否则返回 null（命令据此禁用）。 */
export function outlineHeadingAt(editor: Editor): { line: number; text: string } | null {
  const cursor = editor.getCursor();
  const text = editor.getLine(cursor.line) || "";
  return HEADING_LINE.test(text) ? { line: cursor.line, text } : null;
}

export function toggleOutlineHeadingCommand(host: OutlineCommandHost): Command {
  return {
    id: "toggle-outline-heading",
    name: host.t("command.toggleOutline"),
    checkCallback: (checking) => {
      const editor = host.app.workspace.activeEditor?.editor;
      if (!editor || !outlineHeadingAt(editor)) return false;
      if (checking) return true;
      return host.toggleOutlineHeading?.() ?? false;
    },
  };
}

/** 桌面右键菜单入口；命令面板在手机上也能用同一条命令。 */
export function registerOutlineEditorMenu(host: OutlineCommandHost): void {
  if (typeof host.registerEvent !== "function" || typeof host.app?.workspace?.on !== "function") return;
  host.registerEvent(host.app.workspace.on("editor-menu", (menu, editor) => {
    if (!outlineHeadingAt(editor)) return;
    menu.addItem((item) => item
      .setTitle(host.t("command.toggleOutline"))
      .setIcon("list")
      .onClick(() => host.toggleOutlineHeading?.()));
  }));
}
