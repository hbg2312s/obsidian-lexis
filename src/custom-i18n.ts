"use strict";

/**
 * 本项目（自定义分支）新增的文案集中放在这里，避免改动上游 i18n.ts 的大段内容。
 * 在 i18n.ts 的 MESSAGES 里用扩展运算符并入，键名与上游保持同一命名风格。
 */
export const customMessages: Record<string, { zh: string; en: string }> = {
  "command.lookupSelection": { zh: "主动查词（选中或光标下的词）", en: "Look up selection or word under cursor" },
  "notice.lookupMissing": { zh: "Lexis：词典里没有「{word}」", en: "Lexis: no entry for '{word}'" },
  "notice.lookupFailed": { zh: "Lexis：没能在页面上定位这个词", en: "Lexis: could not locate the word on the page" },
  "popover.mastered": { zh: "标为已掌握：隐去高亮，随时可恢复", en: "Mark as mastered: hide the highlight, restore anytime" },
  "popover.masteredRestore": { zh: "恢复显示（取消归档）", en: "Restore highlight (undo archive)" },
  "notice.mastered": { zh: "「{word}」已标为掌握，高亮已隐去；在 Lexis 主页的「归档」分区可恢复", en: "'{word}' is marked as mastered and its highlight is hidden. Restore it from the Archived section on the Lexis home." },
  "profile.all": { zh: "全部词典", en: "All dictionaries" },
  "profile.default": { zh: "默认", en: "Default" },
  "profile.save": { zh: "保存当前为模式…", en: "Save current as a mode…" },
  "profile.menuAria": { zh: "高亮模式：{name}（点击切换）", en: "Highlight mode: {name} (click to switch)" },
  "profile.switched": { zh: "高亮模式：{name}", en: "Highlight mode: {name}" },
  "command.profileNext": { zh: "切换到下一个高亮模式", en: "Switch to the next highlight mode" },
  "command.profileSave": { zh: "把当前词典开关保存为高亮模式…", en: "Save current dictionaries as a highlight mode…" },
  "settings.highlightFolders": { zh: "只在以下文件夹高亮", en: "Highlight only in these folders" },
  "settings.highlightFoldersDesc": { zh: "每行或逗号分隔；留空表示全库高亮。仅作用于自动高亮。", en: "One per line or comma separated; blank highlights the whole vault. Applies to automatic highlights only." },
  "settings.highlightFoldersPlaceholder": { zh: "文件夹/子文件夹", en: "folder/subfolder" },
  "settings.highlightProfiles": { zh: "高亮模式", en: "Highlight modes" },
  "settings.noProfiles": { zh: "还没有模式。用状态栏的模式按钮，或命令「把当前词典开关保存为高亮模式…」创建。", en: "No modes yet. Use the mode button in the status bar, or the “Save current dictionaries as a highlight mode…” command." },
  "settings.profileCount": { zh: "启用 {count} 个词典", en: "Enables {count} dictionaries" },
  "settings.profileActivate": { zh: "启用", en: "Activate" },
  "settings.profileActive": { zh: "使用中", en: "Active" },
  "collection.showIn": { zh: "只在以下文件夹显示", en: "Show only in these folders" },
  "collection.showInHint": { zh: "留空表示不限；子文件夹自动包含。", en: "Blank means everywhere; subfolders are included." },
  "collection.hideIn": { zh: "在以下文件夹隐藏", en: "Hide in these folders" },
  "collection.hideInHint": { zh: "优先级高于上面的显示范围。", en: "Takes precedence over the show-only list above." },
  "collection.folderRulePlaceholder": { zh: "输入或选择文件夹", en: "Type or pick a folder" },
};