"use strict";

import { MarkdownView, Notice, type App, type Command, type Editor, type EditorPosition, type TFile } from "obsidian";
import type { LexisEntry } from "./types";
import { cleanLookupText } from "./lookup-target";

type LookupRect = { left: number; top: number; width: number; height: number };

interface LookupSource {
  file: TFile | null;
  sentence: string;
  page?: number;
}

export interface LookupSelectionHost {
  app: App;
  index: Map<string, LexisEntry>;
  t(key: string, vars?: Record<string, string | number | boolean>): string;
  resolveIndexKey(value: string): string;
  getSelectionSentence(editor: Editor | null): string;
  showManualLookup(key: string, rect: LookupRect, overlayDoc: Document, source: LookupSource): boolean;
}

type LookupTarget = { editor: Editor; view: MarkdownView; from: EditorPosition; to: EditorPosition; text: string };

/** 实时预览里选区自带屏幕矩形；取不到时退回到 CodeMirror 的光标坐标。 */
function selectionRect(): LookupRect | null {
  try {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (!rect.width && !rect.height) return null;
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  } catch {
    return null;
  }
}

function editorRect(editor: Editor, from: EditorPosition, to: EditorPosition): LookupRect | null {
  const cm = (editor as unknown as {
    cm?: { coordsAtPos?: (pos: number) => { left: number; right: number; top: number; bottom: number } | null };
  }).cm;
  if (!cm?.coordsAtPos) return null;
  try {
    const start = cm.coordsAtPos(editor.posToOffset(from));
    const end = cm.coordsAtPos(editor.posToOffset(to));
    if (!start || !end) return null;
    const left = Math.min(start.left, end.left);
    const right = Math.max(start.right, end.right);
    const top = Math.min(start.top, end.top);
    const bottom = Math.max(start.bottom, end.bottom);
    return { left, top, width: Math.max(1, right - left), height: Math.max(1, bottom - top) };
  } catch {
    return null;
  }
}

/** 选中的词优先；没有选区时取光标所在的词（中英文都交给编辑器判断词边界）。 */
function lookupTarget(host: LookupSelectionHost): LookupTarget | null {
  const view = host.app.workspace.getActiveViewOfType(MarkdownView);
  const editor = view?.editor;
  if (!view || !editor) return null;
  const selection = editor.getSelection();
  let from: EditorPosition;
  let to: EditorPosition;
  let raw: string;
  if (selection.trim()) {
    from = editor.getCursor("from");
    to = editor.getCursor("to");
    raw = selection;
  } else {
    const word = editor.wordAt(editor.getCursor());
    if (!word) return null;
    from = word.from;
    to = word.to;
    raw = editor.getRange(word.from, word.to);
  }
  const text = cleanLookupText(raw);
  if (!text) return null;
  return { editor, view, from, to, text };
}

function runLookup(host: LookupSelectionHost, target: LookupTarget): void {
  const key = host.resolveIndexKey(target.text);
  if (!host.index.has(key)) {
    new Notice(host.t("notice.lookupMissing", { word: target.text }));
    return;
  }
  const rect = selectionRect() ?? editorRect(target.editor, target.from, target.to);
  if (!rect) {
    new Notice(host.t("notice.lookupFailed"));
    return;
  }
  host.showManualLookup(key, rect, target.view.containerEl.ownerDocument, {
    file: target.view.file,
    sentence: host.getSelectionSentence(target.editor),
  });
}

/** 命令面板 / 快捷键入口：把选中或光标下的词当作"主动检索"的查询。 */
export function lookupSelectionCommand(host: LookupSelectionHost): Command {
  return {
    id: "lookup-selection",
    name: host.t("command.lookupSelection"),
    checkCallback: (checking) => {
      const target = lookupTarget(host);
      if (!target) return false;
      if (checking) return true;
      runLookup(host, target);
      return true;
    },
  };
}