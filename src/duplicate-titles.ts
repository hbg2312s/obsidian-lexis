"use strict";

export interface TitleFile {
  path: string;
  basename: string;
}

export interface DuplicateGroup {
  title: string;
  files: TitleFile[];
}

/** 同一个标题（不分大小写、忽略全半角差异）出现在多个词条文件里时，列成一组。 */
export function groupDuplicateTitles(files: TitleFile[]): DuplicateGroup[] {
  const groups = new Map<string, TitleFile[]>();
  for (const file of files) {
    const title = String(file.basename || "").trim();
    if (!title) continue;
    const key = title.normalize("NFC").toLowerCase();
    const list = groups.get(key) || [];
    list.push({ path: file.path, basename: title });
    groups.set(key, list);
  }
  return [...groups.values()]
    .filter((list) => list.length > 1)
    .map((list) => ({
      title: list[0].basename,
      files: [...list].sort((left, right) => left.path.localeCompare(right.path)),
    }))
    .sort((left, right) => left.title.localeCompare(right.title));
}