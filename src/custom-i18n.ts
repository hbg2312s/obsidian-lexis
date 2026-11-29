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
};