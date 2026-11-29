"use strict";

import type { DictionarySetting, HighlightProfile } from "./types";
import { folderContains } from "./dictionary-visibility";

export const DEFAULT_PROFILE_ID = "profile-default";

/** 词典在模式里的稳定标识：有 id 用 id，老数据没有 id 时退回文件夹路径。 */
export function dictionaryKey(dictionary: Pick<DictionarySetting, "id" | "folder">, index = 0): string {
  const id = String(dictionary?.id || "").trim();
  if (id) return id;
  const folder = String(dictionary?.folder || "").trim();
  return folder || `dictionary-${index}`;
}

/** 把当前各词典的高亮开关拍一张快照，作为模式保存。 */
export function captureProfile(dictionaries: Pick<DictionarySetting, "id" | "folder" | "highlight">[], id: string, name: string): HighlightProfile {
  const enabled: string[] = [];
  dictionaries.forEach((dictionary, index) => {
    if (dictionary.highlight === false) return;
    enabled.push(dictionaryKey(dictionary, index));
  });
  return { id, name, enabled };
}

/** 把模式套回词典开关：模式里没有的词典一律关闭。 */
export function applyProfile(profile: HighlightProfile, dictionaries: Pick<DictionarySetting, "id" | "folder" | "highlight">[]): void {
  const enabled = new Set(profile.enabled || []);
  dictionaries.forEach((dictionary, index) => {
    dictionary.highlight = enabled.has(dictionaryKey(dictionary, index));
  });
}

export function findProfile(profiles: HighlightProfile[], id: string): HighlightProfile | null {
  if (!id) return null;
  return profiles.find((profile) => profile.id === id) || null;
}

/** 当前哪些词典是开着的（键与模式里的 enabled 同一套）。 */
export function enabledKeys(dictionaries: Pick<DictionarySetting, "id" | "folder" | "highlight">[]): string[] {
  const keys: string[] = [];
  dictionaries.forEach((dictionary, index) => {
    if (dictionary.highlight === false) return;
    keys.push(dictionaryKey(dictionary, index));
  });
  return keys;
}

/** 当前开关是否与某个模式完全一致（用于面板的"已修改"提示）。 */
export function profileMatches(profile: HighlightProfile, keys: string[]): boolean {
  const current = new Set(keys);
  const saved = new Set(profile.enabled || []);
  if (current.size !== saved.size) return false;
  for (const key of current) if (!saved.has(key)) return false;
  return true;
}

/** 笔记落在哪个"文件夹模式"里；多个命中时取最长的文件夹前缀。 */
export function profileForFolder(profiles: HighlightProfile[], path?: string | null): HighlightProfile | null {
  if (!path) return null;
  let best: HighlightProfile | null = null;
  let bestLength = -1;
  for (const profile of profiles) {
    for (const folder of profile.folders || []) {
      const scope = String(folder || "").trim();
      if (!scope || !folderContains(scope, path)) continue;
      if (scope.length > bestLength) {
        best = profile;
        bestLength = scope.length;
      }
    }
  }
  return best;
}

/** 按路径决定生效模式：文件夹模式优先，否则用手动选中的模式。 */
export function effectiveProfile(profiles: HighlightProfile[], activeId: string, path?: string | null): HighlightProfile | null {
  return profileForFolder(profiles, path) ?? findProfile(profiles, activeId);
}

/** 下一个模式 id（含"全部词典"的空 id），用于命令面板循环切换。 */
export function nextProfileId(profiles: HighlightProfile[], currentId: string): string {
  const ids = ["", ...profiles.map((profile) => profile.id)];
  const index = ids.indexOf(currentId || "");
  return ids[(index + 1) % ids.length] ?? "";
}